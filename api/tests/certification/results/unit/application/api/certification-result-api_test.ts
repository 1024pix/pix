import type { UUID } from 'node:crypto';

import { expect } from 'chai';
import sinon, { type SinonSpy, type SinonStub } from 'sinon';

import * as certificationResultApi from '../../../../../../src/certification/results/application/api/certification-result-api.ts';
import { CERTIFICATION_RESULT_STATUSES } from '../../../../../../src/certification/results/domain/constants.ts';
import {
  CertificationResult,
  UserCertificationResult,
} from '../../../../../../src/certification/results/domain/models/CertificationResult.ts';
import type {
  CertificationDataProps,
  CertificationResultSourceData,
} from '../../../../../../src/certification/results/domain/models/factories/CertificationResultSourceData.ts';
import { usecases } from '../../../../../../src/certification/results/domain/usecases/index.js';
import { PIX_PLUS_EDU_EXTERNAL_LEVELS } from '../../../../../../src/certification/shared/domain/constants/mesh-configuration.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import type { DeletedCertificationResult } from '../../../../../../src/shared/domain/events/CertificationResultsDeletedEvent.ts';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../../src/shared/infrastructure/execution-context-manager.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { preventStubsToBeCalledUnexpectedly } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Results | Unit | application | api | certif results', function () {
  describe('#buildForSession', function () {
    let sessionId: number;
    let certificationResultRepository: {
      save: SinonStub<
        [{ certificationResults: CertificationResult[]; userCertificationResults: UserCertificationResult[] }],
        Promise<void>
      >;
    };
    let certificationResultSourceDataRepository: { findBySessionId: SinonStub };
    let uuidGenerator: () => UUID;
    let featureToggles: { get: SinonStub };
    let logErrorSpy: SinonSpy;
    let dependencies: {
      certificationResultRepository: typeof certificationResultRepository;
      certificationResultSourceDataRepository: typeof certificationResultSourceDataRepository;
      featureToggles: typeof featureToggles;
      uuidGenerator: typeof uuidGenerator;
    };
    let validCertificationItem: CertificationDataProps;
    let brokenCertificationItem: CertificationDataProps;

    beforeEach(function () {
      sinon.stub(DomainTransaction, 'execute').callsFake((lambda: () => unknown) => lambda());
      sessionId = 7402;
      uuidGenerator = () => '00000000-0000-4000-8000-000000000001';
      certificationResultRepository = {
        save: sinon.stub(),
      };
      certificationResultSourceDataRepository = {
        findBySessionId: sinon.stub(),
      };
      featureToggles = { get: sinon.stub() };
      preventStubsToBeCalledUnexpectedly([
        certificationResultRepository.save,
        certificationResultSourceDataRepository.findBySessionId,
        featureToggles.get,
      ]);
      certificationResultRepository.save.resolves();
      sinon.useFakeTimers({ now: new Date('2024-11-23'), toFake: ['Date'] });
      dependencies = {
        certificationResultRepository,
        certificationResultSourceDataRepository,
        featureToggles,
        uuidGenerator,
      };
      logErrorSpy = sinon.spy(logger, 'error');
      validCertificationItem = buildCertificationItem({ certificationCourseId: 1, userId: 11, sessionId });
      brokenCertificationItem = {
        ...buildCertificationItem({ certificationCourseId: 2, userId: 22, sessionId }),
        // @ts-expect-error: broken on purpose, so that the factory rejects it
        pixScore: undefined,
      };
    });

    context('when FT writeNewCertificationResults is disabled', function () {
      it('does nothing', async function () {
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(false);

        await certificationResultApi.buildForSession({
          sessionId,
          dependencies,
        });

        sinon.assert.notCalled(certificationResultRepository.save);
      });
    });

    context('when FT writeNewCertificationResults is enabled', function () {
      beforeEach(function () {
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(true);
      });

      context('when some errors occur when building the certification results', function () {
        it('logs the errors but save the successful built ones anyway', async function () {
          certificationResultSourceDataRepository.findBySessionId
            .withArgs(sessionId)
            .resolves(buildSourceData([validCertificationItem, brokenCertificationItem]));

          await certificationResultApi.buildForSession({
            sessionId,
            dependencies,
          });

          expect(logErrorSpy).to.have.been.calledOnceWithExactly(
            { errors: { 2: ['results.pixScore: Invalid input: expected number, received undefined'] } },
            'Errors encountered when generating certification results',
          );
          sinon.assert.calledOnce(certificationResultRepository.save);
          const [{ certificationResults, userCertificationResults }] =
            certificationResultRepository.save.firstCall.args;
          expect(certificationResults).to.have.lengthOf(1);
          expect(certificationResults[0]).to.be.instanceOf(CertificationResult);
          expect(userCertificationResults).to.deep.equal([
            new UserCertificationResult({
              certificationCourseId: 1,
              userId: 11,
              sessionId,
              organizationLearnerId: null,
              certificationResultId: '00000000-0000-4000-8000-000000000001',
            }),
          ]);
        });
      });

      it('adds the sessionId as correlation info', async function () {
        // given
        let correlationMetadata: unknown;
        certificationResultSourceDataRepository.findBySessionId.withArgs(sessionId).callsFake(() => {
          correlationMetadata = getInContext(CORRELATION_METADATA, null);
          return Promise.resolve(buildSourceData([validCertificationItem]));
        });

        // when
        await executeInContext({}, () => certificationResultApi.buildForSession({ sessionId, dependencies }));

        // then
        expect(correlationMetadata).to.deep.equal({ sessionId });
      });

      context('when no error occurs when building the certification results', function () {
        it('logs nothing and save the successful built ones anyway', async function () {
          certificationResultSourceDataRepository.findBySessionId
            .withArgs(sessionId)
            .resolves(buildSourceData([validCertificationItem]));

          await certificationResultApi.buildForSession({
            sessionId,
            dependencies,
          });

          sinon.assert.notCalled(logErrorSpy);
          sinon.assert.calledOnce(certificationResultRepository.save);
          const [{ certificationResults, userCertificationResults }] =
            certificationResultRepository.save.firstCall.args;
          expect(certificationResults).to.have.lengthOf(1);
          expect(certificationResults[0]).to.be.instanceOf(CertificationResult);
          expect(userCertificationResults).to.deep.equal([
            new UserCertificationResult({
              certificationCourseId: 1,
              userId: 11,
              sessionId,
              organizationLearnerId: null,
              certificationResultId: '00000000-0000-4000-8000-000000000001',
            }),
          ]);
        });
      });
    });
  });

  describe('#deleteForSession', function () {
    it('deletes the certification results of the session within a transaction and returns them', async function () {
      // given
      const sessionId = 7402;
      const executeStub = sinon.stub(DomainTransaction, 'execute').callsFake((lambda: () => unknown) => lambda());
      const deletedCertificationResults: DeletedCertificationResult[] = [
        { certificationResultId: '00000000-0000-4000-8000-000000000001', certificationCourseId: 1 },
      ];
      const certificationResultRepository = {
        deleteBySession: sinon.stub<[number], Promise<DeletedCertificationResult[]>>(),
      };
      certificationResultRepository.deleteBySession.withArgs(sessionId).resolves(deletedCertificationResults);

      // when
      const result = await certificationResultApi.deleteForSession({
        sessionId,
        dependencies: { certificationResultRepository },
      });

      // then
      sinon.assert.calledOnce(executeStub);
      expect(result).to.deep.equal(deletedCertificationResults);
    });
  });

  describe('#updateEduV3ExternalJuryResult', function () {
    it('calls the usecase with the given parameters', async function () {
      // given
      sinon.stub(usecases, 'updateEduV3ExternalJuryResult').resolves();

      // when
      await certificationResultApi.updateEduV3ExternalJuryResult({
        certificationCourseId: 123,
        v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
      });

      // then
      expect(usecases.updateEduV3ExternalJuryResult).to.have.been.calledOnceWithExactly({
        certificationCourseId: 123,
        v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
      });
    });
  });

  describe('#updateEduV2ExternalJuryResult', function () {
    it('calls the usecase with the given parameters', async function () {
      // given
      sinon.stub(usecases, 'updateEduV2ExternalJuryResult').resolves();

      // when
      await certificationResultApi.updateEduV2ExternalJuryResult({
        certificationCourseId: 123,
        v2EduVoletExterneBadgeId: 456,
        v2EduVoletExterneAcquired: true,
      });

      // then
      expect(usecases.updateEduV2ExternalJuryResult).to.have.been.calledOnceWithExactly({
        certificationCourseId: 123,
        v2EduVoletExterneBadgeId: 456,
        v2EduVoletExterneAcquired: true,
      });
    });
  });

  describe('#updateCommentByJury', function () {
    let featureToggles: { get: SinonStub };

    beforeEach(function () {
      sinon.stub(usecases, 'updateCommentByJury').resolves();
      featureToggles = { get: sinon.stub() };
    });

    context('when FT writeNewCertificationResults is disabled', function () {
      it('does not call the usecase', async function () {
        // given
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(false);

        // when
        await certificationResultApi.updateCommentByJury({
          certificationCourseId: 123,
          commentByJury: 'Nouveau commentaire',
          dependencies: { featureToggles },
        });

        // then
        sinon.assert.notCalled(usecases.updateCommentByJury as SinonStub);
      });
    });

    context('when FT writeNewCertificationResults is enabled', function () {
      it('calls the usecase with the given parameters', async function () {
        // given
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(true);

        // when
        await certificationResultApi.updateCommentByJury({
          certificationCourseId: 123,
          commentByJury: 'Nouveau commentaire',
          dependencies: { featureToggles },
        });

        // then
        expect(usecases.updateCommentByJury).to.have.been.calledOnceWithExactly({
          certificationCourseId: 123,
          commentByJury: 'Nouveau commentaire',
        });
      });
    });
  });

  describe('#updateIdentity', function () {
    const identity = {
      firstName: 'Maurice',
      lastName: 'Dupont',
      birthdate: '2000-01-01',
      sex: 'M',
      birthplace: 'PARIS 15',
      birthCountry: 'FRANCE',
      birthPostalCode: '75015',
      birthINSEECode: null,
    };
    let featureToggles: { get: SinonStub };

    beforeEach(function () {
      sinon.stub(usecases, 'updateCertificationResultIdentity').resolves();
      featureToggles = { get: sinon.stub() };
    });

    context('when FT writeNewCertificationResults is disabled', function () {
      it('does not call the usecase', async function () {
        // given
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(false);

        // when
        await certificationResultApi.updateIdentity({
          certificationCourseId: 123,
          identity,
          dependencies: { featureToggles },
        });

        // then
        sinon.assert.notCalled(usecases.updateCertificationResultIdentity as SinonStub);
      });
    });

    context('when FT writeNewCertificationResults is enabled', function () {
      it('calls the usecase with the given parameters', async function () {
        // given
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(true);

        // when
        await certificationResultApi.updateIdentity({
          certificationCourseId: 123,
          identity,
          dependencies: { featureToggles },
        });

        // then
        expect(usecases.updateCertificationResultIdentity).to.have.been.calledOnceWithExactly({
          certificationCourseId: 123,
          identity,
        });
      });
    });
  });
});

function buildSourceData(certificationData: CertificationDataProps[]): CertificationResultSourceData {
  return {
    certificationData,
    learnerData: [],
    cleaData: [],
    pixPlusV2VoletPixData: [],
    pixPlusV2VoletExterneData: [],
  };
}

function buildCertificationItem({
  certificationCourseId,
  userId,
  sessionId,
}: {
  certificationCourseId: number;
  userId: number;
  sessionId: number;
}): CertificationDataProps {
  return {
    certificationCourseId,
    userId,
    sessionId,
    organizationLearnerId: null,
    algorithmEngineVersion: AlgorithmEngineVersion.V3,
    firstName: 'Buffy',
    lastName: 'Summers',
    externalId: null,
    birthdate: '1981-01-18',
    birthplace: 'Sunnydale',
    birthPostalCode: null,
    birthINSEECode: null,
    birthCountry: 'France',
    sex: 'F',
    verificationCode: 'VERIFCODE',
    certificationCenter: 'Centre certification le meilleur',
    startedAt: new Date('2025-12-30'),
    deliveredAt: new Date('2025-12-31'),
    status: CERTIFICATION_RESULT_STATUSES.VALIDATED,
    framework: Frameworks.CORE,
    maxReachableLevel: 7,
    pixScore: 678,
    reachedMeshIndex: 3,
    v3EduExternalJuryResult: null,
    commentByAutoJury: null,
    commentByJury: null,
    commentForOrganization: null,
    commentForCandidate: null,
    competenceMarks: [],
    certificationResultId: null,
    certificationCenterType: null,
  };
}
