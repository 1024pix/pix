import { expect } from 'chai';
import sinon from 'sinon';

import { unrejectCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/unreject-certification-course.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { CertificationCourseUnrejected } from '../../../../../../src/shared/domain/events/deprecated/CertificationCourseUnrejected.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

describe('Certification | Session-management | Unit | Domain | UseCases | unreject-certification-course', function () {
  const certificationCourseId = 123;
  const juryId = 456;
  const now = new Date('2026-12-02T10:00:00Z');
  let clock;
  let certificationCourseRepository;
  let sessionRepository;
  let certificationEvaluationRepository;

  beforeEach(function () {
    clock = sinon.useFakeTimers({ now, toFake: ['Date'] });
    certificationCourseRepository = { get: sinon.stub() };
    sessionRepository = { saveCertification: sinon.stub() };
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
      it(`should unreject the certification course, save it and call ${rescoreMethod}`, async function () {
        // given
        certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
          domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            isRejectedForFraud: true,
            updatedAt: new Date('2020-01-01'),
          }),
        );

        // when
        await unrejectCertificationCourse({
          certificationCourseId,
          juryId,
          certificationCourseRepository,
          sessionRepository,
          certificationEvaluationRepository,
        });

        // then
        expect(sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
          certificationCourse: domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            version,
            isRejectedForFraud: false,
            updatedAt: now,
          }),
        });
        expect(certificationEvaluationRepository[rescoreMethod]).to.have.been.calledOnceWithExactly({
          event: new CertificationCourseUnrejected({ certificationCourseId, juryId }),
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
      const error = await catchErr(unrejectCertificationCourse)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionRepository,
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
