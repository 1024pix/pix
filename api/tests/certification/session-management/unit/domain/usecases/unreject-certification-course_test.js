import { expect } from 'chai';
import sinon from 'sinon';

import { unrejectCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/unreject-certification-course.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { CertificationCourseUnrejected } from '../../../../../../src/shared/domain/events/deprecated/CertificationCourseUnrejected.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | unreject-certification-course', function () {
  const certificationCourseId = 123;
  const juryId = 456;
  const candidateId = 321;
  let certificationCourseRepository;
  let sessionRepository;
  let certificationEvaluationRepository;
  let eventAdapter;

  beforeEach(function () {
    certificationCourseRepository = { get: sinon.stub() };
    sessionRepository = { saveCertification: sinon.stub() };
    certificationEvaluationRepository = {
      rescoreV2Certification: sinon.stub(),
      rescoreV3Certification: sinon.stub(),
    };
    eventAdapter = { onCertificationUnrejected: sinon.stub() };
  });

  [
    { version: AlgorithmEngineVersion.V2, rescoreMethod: 'rescoreV2Certification' },
    { version: AlgorithmEngineVersion.V3, rescoreMethod: 'rescoreV3Certification' },
  ].forEach(({ version, rescoreMethod }) => {
    context(`when certification is a V${version}`, function () {
      it(`should unreject the certification course, save it, call ${rescoreMethod}, then log the event`, async function () {
        // given
        certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
          domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            candidateId,
            isRejectedForFraud: true,
          }),
        );

        // when
        await unrejectCertificationCourse({
          certificationCourseId,
          juryId,
          certificationCourseRepository,
          sessionRepository,
          certificationEvaluationRepository,
          eventAdapter,
        });

        // then
        expect(sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
          certificationCourse: domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            candidateId,
            isRejectedForFraud: false,
          }),
        });
        expect(certificationEvaluationRepository[rescoreMethod]).to.have.been.calledOnceWithExactly({
          event: new CertificationCourseUnrejected({ certificationCourseId, juryId }),
        });
        expect(sessionRepository.saveCertification).to.have.been.calledBefore(
          certificationEvaluationRepository[rescoreMethod],
        );
        expect(eventAdapter.onCertificationUnrejected).to.have.been.calledOnceWithExactly({ candidateId, juryId });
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
      certificationEvaluationRepository.rescoreV3Certification.rejects(rescoringError);

      // when
      const error = await catchErr(unrejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.equal(rescoringError);
      expect(eventAdapter.onCertificationUnrejected).not.to.have.been.called;
    });
  });

  context('when the certification course does not exist', function () {
    it('should throw a NotFoundError', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(unrejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(sessionRepository.saveCertification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
      expect(eventAdapter.onCertificationUnrejected).not.to.have.been.called;
    });
  });
});
