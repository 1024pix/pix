import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationResultsDeletedEvent } from '../../../../shared/domain/events/CertificationResultsDeletedEvent.ts';

export async function unpublishSession({
  sessionId,
  certificationRepository,
  sessionManagementRepository,
  finalizedSessionRepository,
  certificationResultAdapter,
  eventJobPublisherService,
}) {
  const session = await sessionManagementRepository.get({ id: sessionId });

  if (!session) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  await certificationRepository.unpublishCertificationCoursesBySessionId({ sessionId });

  session.publishedAt = null;

  await sessionManagementRepository.updatePublishedAt({ id: sessionId, publishedAt: session.publishedAt });

  await _updateFinalizedSession(finalizedSessionRepository, sessionId);

  const deletedCertificationResults = await certificationResultAdapter.deleteCertificationResults({ sessionId });
  if (deletedCertificationResults.length > 0) {
    await eventJobPublisherService.publishEvent(
      new CertificationResultsDeletedEvent({ sessionId, deletedAt: new Date(), deletedCertificationResults }),
    );
  }

  return sessionManagementRepository.get({ id: sessionId });
}

async function _updateFinalizedSession(finalizedSessionRepository, sessionId) {
  const finalizedSession = await finalizedSessionRepository.get({ sessionId });
  finalizedSession.unpublish();
  await finalizedSessionRepository.save({ finalizedSession });
}
