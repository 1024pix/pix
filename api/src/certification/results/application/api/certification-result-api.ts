import { randomUUID, type UUID } from 'node:crypto';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { DeletedCertificationResult } from '../../../../shared/domain/events/CertificationResultsDeletedEvent.ts';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { CertificationResultFactory } from '../../domain/models/factories/CertificationResultFactory.ts';
import { usecases } from '../../domain/usecases/index.js';
import * as certificationResultRepository from '../../infrastructure/repositories/certification-result-repository.ts';
import * as certificationResultSourceDataRepository from '../../infrastructure/repositories/certification-result-source-data-repository.ts';

export type UpdateIdentityDTO = {
  firstName: string | null;
  lastName: string | null;
  birthdate: string | null;
  sex: string | null;
  birthplace: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
};

type CertificationResultSourceDataRepository = typeof certificationResultSourceDataRepository;
type CertificationResultRepository = typeof certificationResultRepository;

export async function buildForSession({
  sessionId,
  dependencies = {
    certificationResultSourceDataRepository,
    certificationResultRepository,
    uuidGenerator: randomUUID,
    featureToggles,
  },
}: {
  sessionId: number;
  dependencies?: {
    certificationResultSourceDataRepository: Pick<CertificationResultSourceDataRepository, 'findBySessionId'>;
    certificationResultRepository: Pick<CertificationResultRepository, 'save'>;
    uuidGenerator: () => UUID;
    featureToggles: { get: (name: string) => Promise<boolean> };
  };
}): Promise<void> {
  addCorrelationInfo('sessionId', sessionId);
  const writeNewCertificationResults = await dependencies.featureToggles.get('writeNewCertificationResults');
  if (!writeNewCertificationResults) {
    return;
  }
  const sourceData = await dependencies.certificationResultSourceDataRepository.findBySessionId(sessionId);
  const { certificationResults, userCertificationResults, errors } = CertificationResultFactory.buildAll(
    sourceData,
    dependencies.uuidGenerator,
  );
  if (Object.keys(errors).length > 0) {
    logger.error({ errors }, 'Errors encountered when generating certification results');
  }

  await DomainTransaction.execute(() => {
    return dependencies.certificationResultRepository.save({ certificationResults, userCertificationResults });
  });
}

export async function deleteForSession({
  sessionId,
  dependencies = { certificationResultRepository },
}: {
  sessionId: number;
  dependencies?: {
    certificationResultRepository: Pick<CertificationResultRepository, 'deleteBySession'>;
  };
}): Promise<DeletedCertificationResult[]> {
  return DomainTransaction.execute(() => {
    return dependencies.certificationResultRepository.deleteBySession(sessionId);
  });
}

export async function updateEduV3ExternalJuryResult({
  certificationCourseId,
  v3EduExternalJuryResult,
}: {
  certificationCourseId: number;
  v3EduExternalJuryResult: string | null;
}): Promise<void> {
  await usecases.updateEduV3ExternalJuryResult({ certificationCourseId, v3EduExternalJuryResult });
}

export async function updateCommentByJury({
  certificationCourseId,
  commentByJury,
  dependencies = { featureToggles },
}: {
  certificationCourseId: number;
  commentByJury: string | null;
  dependencies?: { featureToggles: { get: (name: string) => Promise<boolean> } };
}): Promise<void> {
  const writeNewCertificationResults = await dependencies.featureToggles.get('writeNewCertificationResults');
  if (!writeNewCertificationResults) {
    return;
  }
  await usecases.updateCommentByJury({ certificationCourseId, commentByJury });
}

export async function updateIdentity({
  certificationCourseId,
  identity,
  dependencies = { featureToggles },
}: {
  certificationCourseId: number;
  identity: UpdateIdentityDTO;
  dependencies?: { featureToggles: { get: (name: string) => Promise<boolean> } };
}): Promise<void> {
  const writeNewCertificationResults = await dependencies.featureToggles.get('writeNewCertificationResults');
  if (!writeNewCertificationResults) {
    return;
  }
  await usecases.updateCertificationResultIdentity({ certificationCourseId, identity });
}

export async function updateEduV2ExternalJuryResult({
  certificationCourseId,
  v2EduVoletExterneBadgeId,
  v2EduVoletExterneAcquired,
}: {
  certificationCourseId: number;
  v2EduVoletExterneBadgeId: number | null;
  v2EduVoletExterneAcquired: boolean | null;
}): Promise<void> {
  await usecases.updateEduV2ExternalJuryResult({
    certificationCourseId,
    v2EduVoletExterneBadgeId,
    v2EduVoletExterneAcquired,
  });
}
