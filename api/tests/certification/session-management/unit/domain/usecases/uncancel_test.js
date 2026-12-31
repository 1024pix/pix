import { expect } from 'chai';
import sinon from 'sinon';

import { uncancel } from '../../../../../../src/certification/session-management/domain/usecases/uncancel.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { NotFinalizedSessionError, NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import CertificationUncancelled from '../../../../../../src/shared/domain/events/deprecated/CertificationUncancelled.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | uncancel', function () {
  const certificationCourseId = 123;
  const sessionId = 789;
  const juryId = 456;
  const candidateId = 321;
  let certificationCourseRepository;
  let sessionManagementRepository;
  let certificationEvaluationRepository;
  let eventAdapter;

  beforeEach(function () {
    certificationCourseRepository = { get: sinon.stub() };
    sessionManagementRepository = { isFinalized: sinon.stub() };
    certificationEvaluationRepository = {
      rescoreV2Certification: sinon.stub(),
      rescoreV3Certification: sinon.stub(),
    };
    eventAdapter = { onCertificationUncancelled: sinon.stub() };
  });

  [
    { version: AlgorithmEngineVersion.V2, rescoreMethod: 'rescoreV2Certification' },
    { version: AlgorithmEngineVersion.V3, rescoreMethod: 'rescoreV3Certification' },
  ].forEach(({ version, rescoreMethod }) => {
    context(`when certification is a V${version}`, function () {
      it(`should uncancel the certification by calling ${rescoreMethod}, then log the event`, async function () {
        // given
        certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
          domainBuilder.certification.sessionManagement.buildCertificationCourse({
            id: certificationCourseId,
            sessionId,
            candidateId,
            version,
          }),
        );
        sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(true);

        // when
        await uncancel({
          certificationCourseId,
          juryId,
          certificationCourseRepository,
          sessionManagementRepository,
          certificationEvaluationRepository,
          eventAdapter,
        });

        // then
        expect(certificationEvaluationRepository[rescoreMethod]).to.have.been.calledOnceWithExactly({
          event: new CertificationUncancelled({ certificationCourseId, juryId }),
        });
        expect(eventAdapter.onCertificationUncancelled).to.have.been.calledOnceWithExactly({ candidateId, juryId });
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
          sessionId,
          version: AlgorithmEngineVersion.V3,
        }),
      );
      sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(true);
      certificationEvaluationRepository.rescoreV3Certification.rejects(rescoringError);

      // when
      const error = await catchErr(uncancel)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionManagementRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.equal(rescoringError);
      expect(eventAdapter.onCertificationUncancelled).not.to.have.been.called;
    });
  });

  context('when the certification course does not exist', function () {
    it('should throw a NotFoundError', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(uncancel)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionManagementRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
      expect(eventAdapter.onCertificationUncancelled).not.to.have.been.called;
    });
  });

  context('when the session is not finalized', function () {
    it('should throw a NotFinalizedSessionError', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          sessionId,
        }),
      );
      sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(false);

      // when
      const error = await catchErr(uncancel)({
        certificationCourseId,
        juryId,
        certificationCourseRepository,
        sessionManagementRepository,
        certificationEvaluationRepository,
        eventAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFinalizedSessionError);
      expect(certificationEvaluationRepository.rescoreV2Certification).not.to.have.been.called;
      expect(certificationEvaluationRepository.rescoreV3Certification).not.to.have.been.called;
      expect(eventAdapter.onCertificationUncancelled).not.to.have.been.called;
    });
  });
});
