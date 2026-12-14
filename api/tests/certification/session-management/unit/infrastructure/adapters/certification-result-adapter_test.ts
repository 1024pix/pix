import type { SinonStub } from 'sinon';
import sinon from 'sinon';

import type {
  CandidateIdentity,
  CandidateIdentityProps,
} from '../../../../../../src/certification/session-management/domain/models/CandidateIdentity.ts';
import * as certificationResultAdapter from '../../../../../../src/certification/session-management/infrastructure/adapters/certification-result-adapter.ts';
import { PIX_PLUS_EDU_EXTERNAL_LEVELS } from '../../../../../../src/certification/shared/domain/constants/mesh-configuration.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCandidateIdentity: (data?: Partial<CandidateIdentityProps>) => CandidateIdentity;
  };
};

describe('Certification | SessionManagement | Unit | Adapter | certification result', function () {
  let certificationResultApi: {
    buildForSession: SinonStub<[{ sessionId: number }], Promise<void>>;
    buildPendingForSession: SinonStub<[{ sessionId: number }], Promise<void>>;
    resetToPendingForSession: SinonStub<[{ sessionId: number }], Promise<void>>;
    deleteForSession: SinonStub<[{ sessionId: number }], Promise<void>>;
    updateEduV3ExternalJuryResult: SinonStub<
      [{ certificationCourseId: number; v3EduExternalJuryResult: string | null }],
      Promise<void>
    >;
    updateEduV2ExternalJuryResult: SinonStub<
      [
        {
          certificationCourseId: number;
          v2EduVoletExterneBadgeId: number | null;
          v2EduVoletExterneAcquired: boolean | null;
        },
      ],
      Promise<void>
    >;
    updateCommentByJury: SinonStub<[{ certificationCourseId: number; commentByJury: string | null }], Promise<void>>;
    updateIdentity: SinonStub<
      [{ certificationCourseId: number; identity: Record<string, string | null> }],
      Promise<void>
    >;
  };
  let dependencies: { certificationResultApi: typeof certificationResultApi };

  beforeEach(function () {
    certificationResultApi = {
      buildForSession: sinon.stub(),
      buildPendingForSession: sinon.stub(),
      resetToPendingForSession: sinon.stub(),
      deleteForSession: sinon.stub(),
      updateEduV3ExternalJuryResult: sinon.stub(),
      updateEduV2ExternalJuryResult: sinon.stub(),
      updateCommentByJury: sinon.stub(),
      updateIdentity: sinon.stub(),
    };
    certificationResultApi.buildForSession.resolves();
    certificationResultApi.buildPendingForSession.resolves();
    certificationResultApi.resetToPendingForSession.resolves();
    certificationResultApi.deleteForSession.resolves();
    certificationResultApi.updateEduV3ExternalJuryResult.resolves();
    certificationResultApi.updateEduV2ExternalJuryResult.resolves();
    certificationResultApi.updateCommentByJury.resolves();
    certificationResultApi.updateIdentity.resolves();
    dependencies = {
      certificationResultApi,
    };
  });

  context('#buildCertificationResults', function () {
    it('triggers computing certification results by passing the session id', async function () {
      await certificationResultAdapter.buildCertificationResults({
        sessionId: 123,
        dependencies,
      });

      sinon.assert.calledOnceWithExactly(certificationResultApi.buildForSession, {
        sessionId: 123,
      });
    });
  });

  context('#buildPendingCertificationResults', function () {
    it('triggers building pending certification results by passing the session id', async function () {
      await certificationResultAdapter.buildPendingCertificationResults({
        sessionId: 123,
        dependencies,
      });

      sinon.assert.calledOnceWithExactly(certificationResultApi.buildPendingForSession, {
        sessionId: 123,
      });
    });
  });

  context('#resetCertificationResultsToPending', function () {
    it('triggers resetting certification results to pending by passing the session id', async function () {
      await certificationResultAdapter.resetCertificationResultsToPending({
        sessionId: 123,
        dependencies,
      });

      sinon.assert.calledOnceWithExactly(certificationResultApi.resetToPendingForSession, {
        sessionId: 123,
      });
    });
  });

  context('#deleteCertificationResults', function () {
    it('triggers deleting certification results by passing the session id', async function () {
      await certificationResultAdapter.deleteCertificationResults({
        sessionId: 123,
        dependencies,
      });

      sinon.assert.calledOnceWithExactly(certificationResultApi.deleteForSession, {
        sessionId: 123,
      });
    });
  });

  context('#updateEduV3ExternalJuryResult', function () {
    it('updates the external jury result by passing the certification course id and the result', async function () {
      await certificationResultAdapter.updateEduV3ExternalJuryResult({
        certificationCourseId: 123,
        eduV3ExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
        dependencies,
      });

      sinon.assert.calledOnceWithExactly(certificationResultApi.updateEduV3ExternalJuryResult, {
        certificationCourseId: 123,
        v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
      });
    });
  });

  context('#updateEduV2ExternalJuryResult', function () {
    it('updates the external jury result by passing the certification course id, the badge and the acquisition', async function () {
      await certificationResultAdapter.updateEduV2ExternalJuryResult({
        certificationCourseId: 123,
        v2EduVoletExterneBadgeId: 456,
        v2EduVoletExterneAcquired: true,
        dependencies,
      });

      sinon.assert.calledOnceWithExactly(certificationResultApi.updateEduV2ExternalJuryResult, {
        certificationCourseId: 123,
        v2EduVoletExterneBadgeId: 456,
        v2EduVoletExterneAcquired: true,
      });
    });
  });

  context('#updateCommentByJury', function () {
    it('updates the jury comment by passing the certification course id and the comment', async function () {
      // when
      await certificationResultAdapter.updateCommentByJury({
        certificationCourseId: 123,
        commentByJury: 'Nouveau commentaire',
        dependencies,
      });

      // then
      sinon.assert.calledOnceWithExactly(certificationResultApi.updateCommentByJury, {
        certificationCourseId: 123,
        commentByJury: 'Nouveau commentaire',
      });
    });
  });

  context('#updateCertificationResultIdentity', function () {
    it('updates the identity by passing the certification course id and the identity', async function () {
      // given
      const candidateIdentity = certificationDomainBuilder.sessionManagement.buildCandidateIdentity({
        certificationCourseId: 123,
        firstName: 'Maurice',
        lastName: 'Dupont',
        birthdate: '2000-01-01',
        sex: 'F',
        birthplace: 'PARIS 15',
        birthCountry: 'FRANCE',
        birthPostalCode: '75015',
        birthINSEECode: null,
      });

      // when
      await certificationResultAdapter.updateCertificationResultIdentity({ candidateIdentity, dependencies });

      // then
      sinon.assert.calledOnceWithExactly(certificationResultApi.updateIdentity, {
        certificationCourseId: 123,
        identity: {
          firstName: 'Maurice',
          lastName: 'Dupont',
          birthdate: '2000-01-01',
          sex: 'F',
          birthplace: 'PARIS 15',
          birthCountry: 'FRANCE',
          birthPostalCode: '75015',
          birthINSEECode: null,
        },
      });
    });

    ['', null].forEach((sex) => {
      it(`passes a null sex when the candidate sex is "${sex}"`, async function () {
        // given
        const candidateIdentity = certificationDomainBuilder.sessionManagement.buildCandidateIdentity({ sex });

        // when
        await certificationResultAdapter.updateCertificationResultIdentity({ candidateIdentity, dependencies });

        // then
        sinon.assert.calledOnceWithExactly(
          certificationResultApi.updateIdentity,
          sinon.match({ identity: sinon.match({ sex: null }) }),
        );
      });
    });
  });
});
