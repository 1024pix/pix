import * as certificationResultApi from '../../../results/application/api/certification-result-api.ts';
import type { CandidateIdentity } from '../../domain/models/CandidateIdentity.ts';

type CertificationResultApi = typeof certificationResultApi;

export async function buildCertificationResults({
  sessionId,
  dependencies = { certificationResultApi },
}: {
  sessionId: number;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'buildForSession'> };
}): Promise<void> {
  await dependencies.certificationResultApi.buildForSession({ sessionId });
}

export async function buildPendingCertificationResults({
  sessionId,
  dependencies = { certificationResultApi },
}: {
  sessionId: number;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'buildPendingForSession'> };
}): Promise<void> {
  await dependencies.certificationResultApi.buildPendingForSession({ sessionId });
}

export async function resetCertificationResultsToPending({
  sessionId,
  dependencies = { certificationResultApi },
}: {
  sessionId: number;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'resetToPendingForSession'> };
}): Promise<void> {
  await dependencies.certificationResultApi.resetToPendingForSession({ sessionId });
}

export async function deleteCertificationResults({
  sessionId,
  dependencies = { certificationResultApi },
}: {
  sessionId: number;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'deleteForSession'> };
}): Promise<void> {
  await dependencies.certificationResultApi.deleteForSession({ sessionId });
}
/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {string | null} params.eduV3ExternalJuryResult
 */
export async function updateEduV3ExternalJuryResult({
  certificationCourseId,
  eduV3ExternalJuryResult,
  dependencies = { certificationResultApi },
}: {
  certificationCourseId: number;
  eduV3ExternalJuryResult: string | null;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'updateEduV3ExternalJuryResult'> };
}) {
  await dependencies.certificationResultApi.updateEduV3ExternalJuryResult({
    certificationCourseId,
    v3EduExternalJuryResult: eduV3ExternalJuryResult,
  });
}

export async function updateEduV2ExternalJuryResult({
  certificationCourseId,
  v2EduVoletExterneBadgeId,
  v2EduVoletExterneAcquired,
  dependencies = { certificationResultApi },
}: {
  certificationCourseId: number;
  v2EduVoletExterneBadgeId: number | null;
  v2EduVoletExterneAcquired: boolean | null;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'updateEduV2ExternalJuryResult'> };
}) {
  await dependencies.certificationResultApi.updateEduV2ExternalJuryResult({
    certificationCourseId,
    v2EduVoletExterneBadgeId,
    v2EduVoletExterneAcquired,
  });
}

export async function updateCommentByJury({
  certificationCourseId,
  commentByJury,
  dependencies = { certificationResultApi },
}: {
  certificationCourseId: number;
  commentByJury: string | null;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'updateCommentByJury'> };
}): Promise<void> {
  await dependencies.certificationResultApi.updateCommentByJury({ certificationCourseId, commentByJury });
}

export async function updateCertificationResultIdentity({
  candidateIdentity,
  dependencies = { certificationResultApi },
}: {
  candidateIdentity: CandidateIdentity;
  dependencies?: { certificationResultApi: Pick<CertificationResultApi, 'updateIdentity'> };
}): Promise<void> {
  await dependencies.certificationResultApi.updateIdentity({
    certificationCourseId: candidateIdentity.certificationCourseId,
    identity: {
      firstName: candidateIdentity.firstName ?? null,
      lastName: candidateIdentity.lastName ?? null,
      birthdate: candidateIdentity.birthdate ?? null,
      sex: candidateIdentity.sex || null,
      birthplace: candidateIdentity.birthplace,
      birthCountry: candidateIdentity.birthCountry,
      birthPostalCode: candidateIdentity.birthPostalCode,
      birthINSEECode: candidateIdentity.birthINSEECode,
    },
  });
}
