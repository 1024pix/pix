import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';

export async function unpublishSession({
  sessionId,
  certificationRepository,
  sessionManagementRepository,
  finalizedSessionRepository,
  certificationResultAdapter,
}) {
  const session = await sessionManagementRepository.get({ id: sessionId });

  if (!session) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  const finalizedSession = await finalizedSessionRepository.get({ sessionId });
  finalizedSession.unpublish();

  await DomainTransaction.execute(async () => {
    await certificationRepository.unpublishCertificationCoursesBySessionId({ sessionId });
    await sessionManagementRepository.updatePublishedAt({ id: sessionId, publishedAt: null });
    await finalizedSessionRepository.save({ finalizedSession });
    await certificationResultAdapter.deleteCertificationResults({ sessionId });
  });

  return sessionManagementRepository.get({ id: sessionId });
}
