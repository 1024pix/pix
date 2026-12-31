import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationCourseRejected } from '../../../../../../src/certification/session-management/domain/events/CertificationCourseRejected.js';
import { rejectCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/reject-certification-course.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | reject-certification-course', function () {
  const certificationCourseId = 123;
  const juryId = 456;
  const candidateId = 321;
  let certificationCourseRepository;
  let sessionRepository;
  let courseAssessmentResultRepository;
  let certificationEvaluationRepository;
  let eventAdapter;

  beforeEach(function () {
    certificationCourseRepository = { get: sinon.stub() };
    sessionRepository = { saveCertification: sinon.stub() };
    courseAssessmentResultRepository = { getLatestAssessmentResult: sinon.stub() };
    certificationEvaluationRepository = {
      rescoreV2Certification: sinon.stub(),
      rescoreV3Certification: sinon.stub(),
    };
    eventAdapter = { onCertificationRejected: sinon.stub() };
  });

  [
    { version: AlgorithmEngineVersion.V2, rescoreMethod: 'rescoreV2Certification' },
    { version: AlgorithmEngineVersion.V3, rescoreMethod: 'rescoreV3Certification' },
  ].forEach(({ version, rescoreMethod }) => {
    context(`when certification is a V${version}`, function () {
      it(`should reject the certification course, save it, call ${rescoreMethod}, then log the event`, async function () {
        // given
        certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
          domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            candidateId,
            isRejectedForFraud: false,
          }),
        );
        courseAssessmentResultRepository.getLatestAssessmentResult
          .withArgs({ certificationCourseId })
          .resolves(domainBuilder.buildAssessmentResult());

        // when
        await rejectCertificationCourse({
          certificationCourseId,
          juryId,
          certificationCourseRepository,
          sessionRepository,
          courseAssessmentResultRepository,
          certificationEvaluationRepository,
          eventAdapter,
        });

        // then
        expect(sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
          certificationCourse: domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            candidateId,
            isRejectedForFraud: true,
          }),
        });
        expect(certificationEvaluationRepository[rescoreMethod]).to.have.been.calledOnceWithExactly({
          event: new CertificationCourseRejected({ certificationCourseId, juryId }),
        });
        expect(sessionRepository.saveCertification).to.have.been.calledBefore(
          certificationEvaluationRepository[rescoreMethod],
        );
        expect(eventAdapter.onCertificationRejected).to.have.been.calledOnceWithExactly({ candidateId, juryId });
      });
    });
  });

  context('when the rescoring fails', function () {
    it('should throw the error without logging the event', async function () {
      // given
      const rescoringError = new Error('rescoring failed');
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          version: AlgorithmEngineVersion.V3,
        }),
      );
      courseAssessmentResultRepository.getLatestAssessmentResult
        .withArgs({ certificationCourseId })
        .resolves(domainBuilder.buildAssessmentResult());
      certificationEvaluationRepository.rescoreV3Certification.rejects(rescoringError);

      // when
      const error = await catchErr(rejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
        courseAssessmentResultRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.equal(rescoringError);
      expect(eventAdapter.onCertificationRejected).not.to.have.been.called;
    });
  });

  context('when the certification course does not exist', function () {
    it('should throw a NotFoundError', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(rejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
        courseAssessmentResultRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(sessionRepository.saveCertification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
      expect(eventAdapter.onCertificationRejected).not.to.have.been.called;
    });
  });

  context('when the certification course has no assessment result', function () {
    it('should throw a NotFoundError', async function () {
      // given
      certificationCourseRepository.get
        .withArgs({ id: certificationCourseId })
        .resolves(
          domainBuilder.certification.sessionManagement.buildCertificationCourse({ id: certificationCourseId }),
        );
      courseAssessmentResultRepository.getLatestAssessmentResult.withArgs({ certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(rejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
        courseAssessmentResultRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(sessionRepository.saveCertification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
      expect(eventAdapter.onCertificationRejected).not.to.have.been.called;
    });
  });
});
