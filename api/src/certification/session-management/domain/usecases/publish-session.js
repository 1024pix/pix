import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { SessionPublishedEvent } from '../../../../shared/domain/events/SessionPublishedEvent.ts';
import { AssessmentResult } from '../../../../shared/domain/models/AssessmentResult.js';
import { CertificationCourseNotPublishableError, SessionAlreadyPublishedError } from '../errors.js';

export async function publishSession({
  sessionId,
  certificationRepository,
  finalizedSessionRepository,
  sessionManagementRepository,
  certificationResultAdapter,
  eventJobPublisherService,
}) {
  const session = await sessionManagementRepository.get({ id: sessionId });
  if (!session) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  if (session.isPublished()) {
    throw new SessionAlreadyPublishedError();
  }

  const certificationCourseIds = await certificationRepository.getStatusesBySessionId(sessionId);

  if (isAnyCertificationNotPublishable(certificationCourseIds)) {
    throw new CertificationCourseNotPublishableError(sessionId);
  }

  const finalizedSession = await finalizedSessionRepository.get({ sessionId });
  finalizedSession.publish();
  const { publishedAt } = finalizedSession;

  await DomainTransaction.execute(async () => {
    await finalizedSessionRepository.save({ finalizedSession });
    await certificationRepository.publishCertificationCourses({ certificationCourseIds, publishedAt });
    await sessionManagementRepository.updatePublishedAt({ id: sessionId, publishedAt });
    await certificationResultAdapter.buildCertificationResults({ sessionId });
  });

  await eventJobPublisherService.publishEvent(new SessionPublishedEvent({ sessionId, publishedAt }));
}

function isAnyCertificationNotPublishable(certificationStatuses) {
  const hasCertificationWithNoAssessmentResultStatus = hasCertificationWithNoScoring(certificationStatuses);
  return hasCertificationInError(certificationStatuses) || hasCertificationWithNoAssessmentResultStatus;
}

function hasCertificationInError(certificationStatus) {
  return certificationStatus.some(
    ({ pixCertificationStatus }) => pixCertificationStatus === AssessmentResult.status.ERROR,
  );
}

function hasCertificationWithNoScoring(certificationStatuses) {
  return certificationStatuses.some(({ pixCertificationStatus }) => pixCertificationStatus === null);
}
