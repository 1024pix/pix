import type { UUID } from 'node:crypto';

import { expect } from 'chai';
import sinon, { type SinonSpy, type SinonStub } from 'sinon';

import * as certificationResultApi from '../../../../../../src/certification/results/application/api/certification-result-api.ts';
import {
  ACCESS_MODALITIES,
  CERTIFICATION_RESULT_STATUSES,
} from '../../../../../../src/certification/results/domain/constants.ts';
import type {
  CertificationDataProps,
  CertificationResultSourceData,
  PendingCertificationDataProps,
  PendingCertificationResultSourceData,
} from '../../../../../../src/certification/results/domain/models/factories/CertificationResultSourceData.ts';
import {
  CertificationResult,
  UserCertificationResult,
} from '../../../../../../src/certification/results/domain/models/NewCertificationResult.ts';
import { PendingCertificationResult } from '../../../../../../src/certification/results/domain/models/PendingCertificationResult.ts';
import { usecases } from '../../../../../../src/certification/results/domain/usecases/index.js';
import { PIX_PLUS_EDU_EXTERNAL_LEVELS } from '../../../../../../src/certification/shared/domain/constants/mesh-configuration.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../../src/shared/infrastructure/execution-context-manager.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { preventStubsToBeCalledUnexpectedly } from '../../../../../tooling/test-utils/error.ts';

const resultsDomainBuilder = (
  domainBuilder.certification as {
    results: { buildNewCertificationResult: (data: Record<string, unknown>) => CertificationResult };
  }
).results;

describe('Certification | Results | Unit | application | api | certif results', function () {
  describe('#buildForSession', function () {
    let sessionId: number;
    let newCertificationResultRepository: {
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
      newCertificationResultRepository: typeof newCertificationResultRepository;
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
      newCertificationResultRepository = {
        save: sinon.stub(),
      };
      certificationResultSourceDataRepository = {
        findBySessionId: sinon.stub(),
      };
      featureToggles = { get: sinon.stub() };
      preventStubsToBeCalledUnexpectedly([
        newCertificationResultRepository.save,
        certificationResultSourceDataRepository.findBySessionId,
        featureToggles.get,
      ]);
      newCertificationResultRepository.save.resolves();
      sinon.useFakeTimers({ now: new Date('2024-11-23'), toFake: ['Date'] });
      dependencies = {
        newCertificationResultRepository,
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

        sinon.assert.notCalled(newCertificationResultRepository.save);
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
          sinon.assert.calledOnce(newCertificationResultRepository.save);
          const [{ certificationResults, userCertificationResults }] =
            newCertificationResultRepository.save.firstCall.args;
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
          sinon.assert.calledOnce(newCertificationResultRepository.save);
          const [{ certificationResults, userCertificationResults }] =
            newCertificationResultRepository.save.firstCall.args;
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

  describe('#buildPendingForSession', function () {
    const sessionId = 7402;
    let newCertificationResultRepository: {
      savePending: SinonStub<
        [
          {
            pendingCertificationResults: PendingCertificationResult[];
            userCertificationResults: UserCertificationResult[];
          },
        ],
        Promise<void>
      >;
    };
    let certificationResultSourceDataRepository: {
      findPendingBySessionId: SinonStub<[number], Promise<PendingCertificationResultSourceData>>;
    };
    let featureToggles: { get: SinonStub };
    let executeStub: SinonStub;
    let logErrorSpy: SinonSpy;
    let dependencies: {
      newCertificationResultRepository: typeof newCertificationResultRepository;
      certificationResultSourceDataRepository: typeof certificationResultSourceDataRepository;
      featureToggles: typeof featureToggles;
      uuidGenerator: () => UUID;
    };

    beforeEach(function () {
      executeStub = sinon.stub(DomainTransaction, 'execute').callsFake((lambda: () => unknown) => lambda());
      newCertificationResultRepository = { savePending: sinon.stub() };
      certificationResultSourceDataRepository = { findPendingBySessionId: sinon.stub() };
      featureToggles = { get: sinon.stub() };
      preventStubsToBeCalledUnexpectedly([
        newCertificationResultRepository.savePending,
        certificationResultSourceDataRepository.findPendingBySessionId,
        featureToggles.get,
      ]);
      newCertificationResultRepository.savePending.resolves();
      logErrorSpy = sinon.spy(logger, 'error');
      dependencies = {
        newCertificationResultRepository,
        certificationResultSourceDataRepository,
        featureToggles,
        uuidGenerator: () => '00000000-0000-4000-8000-000000000001',
      };
    });

    context('when FT writeNewCertificationResults is disabled', function () {
      it('does nothing', async function () {
        // given
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(false);

        // when
        await certificationResultApi.buildPendingForSession({ sessionId, dependencies });

        // then
        sinon.assert.notCalled(newCertificationResultRepository.savePending);
      });
    });

    context('when FT writeNewCertificationResults is enabled', function () {
      beforeEach(function () {
        featureToggles.get.withArgs('writeNewCertificationResults').resolves(true);
      });

      it('saves the pending certification results of the session within a transaction', async function () {
        // given
        certificationResultSourceDataRepository.findPendingBySessionId.withArgs(sessionId).resolves({
          certificationData: [buildPendingCertificationItem({ certificationCourseId: 1, userId: 11, sessionId })],
          learnerData: [],
        });

        // when
        await certificationResultApi.buildPendingForSession({ sessionId, dependencies });

        // then
        sinon.assert.notCalled(logErrorSpy);
        sinon.assert.calledOnce(executeStub);
        sinon.assert.calledOnceWithExactly(newCertificationResultRepository.savePending, {
          pendingCertificationResults: [
            new PendingCertificationResult({
              id: '00000000-0000-4000-8000-000000000001',
              ...pendingIdentity,
            }),
          ],
          userCertificationResults: [
            new UserCertificationResult({
              certificationCourseId: 1,
              userId: 11,
              sessionId,
              organizationLearnerId: null,
              certificationResultId: '00000000-0000-4000-8000-000000000001',
            }),
          ],
        });
      });

      it('adds the sessionId as correlation info', async function () {
        // given
        let correlationMetadata: unknown;
        certificationResultSourceDataRepository.findPendingBySessionId.withArgs(sessionId).callsFake(() => {
          correlationMetadata = getInContext(CORRELATION_METADATA, null);
          return Promise.resolve({ certificationData: [], learnerData: [] });
        });

        // when
        await executeInContext({}, () => certificationResultApi.buildPendingForSession({ sessionId, dependencies }));

        // then
        expect(correlationMetadata).to.deep.equal({ sessionId });
      });

      it('logs the errors but saves the successfully built ones anyway', async function () {
        // given
        certificationResultSourceDataRepository.findPendingBySessionId.withArgs(sessionId).resolves({
          certificationData: [
            buildPendingCertificationItem({ certificationCourseId: 1, userId: 11, sessionId }),
            {
              ...buildPendingCertificationItem({ certificationCourseId: 2, userId: 22, sessionId }),
              algorithmEngineVersion: AlgorithmEngineVersion.V1,
            },
          ],
          learnerData: [],
        });

        // when
        await certificationResultApi.buildPendingForSession({ sessionId, dependencies });

        // then
        expect(logErrorSpy).to.have.been.calledOnceWithExactly(
          { errors: { 2: ['algorithmEngineVersion: Invalid option: expected one of 2|3'] } },
          'Errors encountered when generating pending certification results',
        );
        sinon.assert.calledOnce(newCertificationResultRepository.savePending);
        const [{ pendingCertificationResults }] = newCertificationResultRepository.savePending.firstCall.args;
        expect(pendingCertificationResults).to.have.lengthOf(1);
      });
    });
  });

  describe('#resetToPendingForSession', function () {
    const sessionId = 7402;
    let newCertificationResultRepository: {
      findPublishedBySessionId: SinonStub<[number], Promise<CertificationResult[]>>;
      savePending: SinonStub<
        [
          {
            pendingCertificationResults: PendingCertificationResult[];
            userCertificationResults: UserCertificationResult[];
          },
        ],
        Promise<void>
      >;
    };
    let executeStub: SinonStub;

    beforeEach(function () {
      executeStub = sinon.stub(DomainTransaction, 'execute').callsFake((lambda: () => unknown) => lambda());
      newCertificationResultRepository = { findPublishedBySessionId: sinon.stub(), savePending: sinon.stub() };
      preventStubsToBeCalledUnexpectedly([
        newCertificationResultRepository.findPublishedBySessionId,
        newCertificationResultRepository.savePending,
      ]);
      newCertificationResultRepository.savePending.resolves();
    });

    it('turns the published certification results of the session back to pending, within a transaction', async function () {
      // given
      const firstCertificationResult = resultsDomainBuilder.buildNewCertificationResult({
        id: '00000000-0000-4000-8000-000000000001',
      });
      const secondCertificationResult = resultsDomainBuilder.buildNewCertificationResult({
        id: '00000000-0000-4000-8000-000000000002',
      });
      newCertificationResultRepository.findPublishedBySessionId
        .withArgs(sessionId)
        .resolves([firstCertificationResult, secondCertificationResult]);

      // when
      await certificationResultApi.resetToPendingForSession({
        sessionId,
        dependencies: { newCertificationResultRepository },
      });

      // then
      sinon.assert.calledOnce(executeStub);
      sinon.assert.calledOnceWithExactly(newCertificationResultRepository.savePending, {
        pendingCertificationResults: [
          firstCertificationResult.backToPending(),
          secondCertificationResult.backToPending(),
        ],
        userCertificationResults: [],
      });
    });

    it('does not save anything when the session has no published certification result', async function () {
      // given
      newCertificationResultRepository.findPublishedBySessionId.withArgs(sessionId).resolves([]);

      // when
      await certificationResultApi.resetToPendingForSession({
        sessionId,
        dependencies: { newCertificationResultRepository },
      });

      // then
      sinon.assert.notCalled(newCertificationResultRepository.savePending);
    });
  });

  describe('#deleteForSession', function () {
    it('deletes the certification results of the session within a transaction', async function () {
      // given
      const sessionId = 7402;
      const executeStub = sinon.stub(DomainTransaction, 'execute').callsFake((lambda: () => unknown) => lambda());
      const newCertificationResultRepository = {
        deleteBySession: sinon.stub<[number], Promise<void>>().resolves(),
      };

      // when
      await certificationResultApi.deleteForSession({
        sessionId,
        dependencies: { newCertificationResultRepository },
      });

      // then
      sinon.assert.calledOnce(executeStub);
      sinon.assert.calledOnceWithExactly(newCertificationResultRepository.deleteBySession, sessionId);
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

const pendingIdentity = {
  algorithmEngineVersion: AlgorithmEngineVersion.V3,
  firstName: 'Buffy',
  middleName: null,
  thirdName: null,
  lastName: 'Summers',
  externalId: null,
  nationalStudentId: null,
  birthdate: '1981-01-18',
  birthplace: 'Sunnydale',
  birthPostalCode: null,
  birthINSEECode: null,
  birthCountry: 'France',
  sex: 'F',
  verificationCode: 'VERIFCODE',
  certificationCenter: 'Centre certification le meilleur',
  startedAt: new Date('2025-12-30'),
  framework: Frameworks.CORE,
  accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE,
};

function buildPendingCertificationItem({
  certificationCourseId,
  userId,
  sessionId,
}: {
  certificationCourseId: number;
  userId: number;
  sessionId: number;
}): PendingCertificationDataProps {
  return {
    certificationCourseId,
    userId,
    sessionId,
    organizationLearnerId: null,
    algorithmEngineVersion: pendingIdentity.algorithmEngineVersion,
    firstName: pendingIdentity.firstName,
    lastName: pendingIdentity.lastName,
    externalId: pendingIdentity.externalId,
    birthdate: pendingIdentity.birthdate,
    birthplace: pendingIdentity.birthplace,
    birthPostalCode: pendingIdentity.birthPostalCode,
    birthINSEECode: pendingIdentity.birthINSEECode,
    birthCountry: pendingIdentity.birthCountry,
    sex: pendingIdentity.sex,
    verificationCode: pendingIdentity.verificationCode,
    certificationCenter: pendingIdentity.certificationCenter,
    startedAt: pendingIdentity.startedAt,
    framework: pendingIdentity.framework,
    certificationResultId: null,
    certificationCenterType: null,
  };
}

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
