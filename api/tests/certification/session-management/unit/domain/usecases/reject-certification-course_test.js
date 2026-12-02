import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationCourseRejected } from '../../../../../../src/certification/session-management/domain/events/CertificationCourseRejected.js';
import { rejectCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/reject-certification-course.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

describe('Certification | Session-management | Unit | Domain | UseCases | reject-certification-course', function () {
  const certificationCourseId = 123;
  const juryId = 456;
  const now = new Date('2026-12-02T10:00:00Z');
  let clock;
  let certificationCourseRepository;
  let sessionRepository;
  let courseAssessmentResultRepository;
  let certificationEvaluationRepository;

  beforeEach(function () {
    clock = sinon.useFakeTimers({ now, toFake: ['Date'] });
    certificationCourseRepository = { get: sinon.stub() };
    sessionRepository = { saveCertification: sinon.stub() };
    courseAssessmentResultRepository = { getLatestAssessmentResult: sinon.stub() };
    certificationEvaluationRepository = {
      rescoreV2Certification: sinon.stub(),
      rescoreV3Certification: sinon.stub(),
    };
  });

  afterEach(function () {
    clock.restore();
  });

  [
    { version: AlgorithmEngineVersion.V2, rescoreMethod: 'rescoreV2Certification' },
    { version: AlgorithmEngineVersion.V3, rescoreMethod: 'rescoreV3Certification' },
  ].forEach(({ version, rescoreMethod }) => {
    context(`when certification is a V${version}`, function () {
      it(`should reject the certification course, save it and call ${rescoreMethod}`, async function () {
        // given
        certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
          domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            isRejectedForFraud: false,
            updatedAt: new Date('2020-01-01'),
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
        });

        // then
        expect(sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
          certificationCourse: domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            isRejectedForFraud: true,
            updatedAt: now,
          }),
        });
        expect(certificationEvaluationRepository[rescoreMethod]).to.have.been.calledOnceWithExactly({
          event: new CertificationCourseRejected({ certificationCourseId, juryId }),
        });
        expect(sessionRepository.saveCertification).to.have.been.calledBefore(
          certificationEvaluationRepository[rescoreMethod],
        );
      });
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
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(sessionRepository.saveCertification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
    });
  });

  context('when the certification course has no assessment result', function () {
    it('should throw a NotFoundError', async function () {
      // given
      certificationCourseRepository.get
        .withArgs({ id: certificationCourseId })
        .resolves(domainBuilder.certification.sessionManagement.buildCertificationCourse({ id: certificationCourseId }));
      courseAssessmentResultRepository.getLatestAssessmentResult.withArgs({ certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(rejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
        courseAssessmentResultRepository,
        certificationEvaluationRepository,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(sessionRepository.saveCertification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
    });
  });
});
