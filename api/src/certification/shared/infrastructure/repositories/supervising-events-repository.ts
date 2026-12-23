import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { getTopic } from '../../../../shared/infrastructure/pubsub.js';
import { child } from '../../../../shared/infrastructure/utils/logger.js';

const logger = child('certification:supervising-events', { event: 'supervising-events' }, {});

/**
 * Tells the invigilators that something changed in the session of the given assessment.
 *
 * It only sends a signal, invigilators then fetch the up-to-date session. A failure must never
 * prevent the candidate from going on, so it is only logged.
 */
export async function notifyAssessmentChanged({ assessmentId }: { assessmentId: number }): Promise<void> {
  try {
    const knexConn = DomainTransaction.getConnection();
    const certificationCourse = await knexConn('certification-courses')
      .select('certification-courses.sessionId')
      .join('assessments', 'assessments.certificationCourseId', 'certification-courses.id')
      .where('assessments.id', assessmentId)
      .first<{ sessionId: number } | undefined>();

    if (!certificationCourse) return;

    _getSessionTopic(certificationCourse.sessionId).publish({ type: 'session-updated' });
  } catch (err) {
    logger.error({ err, assessmentId }, 'Could not notify invigilators');
  }
}

/**
 * @returns a function that ends the subscription
 */
export function subscribeToSession({
  sessionId,
  onSessionUpdated,
}: {
  sessionId: number;
  onSessionUpdated: () => void;
}): () => void {
  return _getSessionTopic(sessionId).subscribe(onSessionUpdated);
}

function _getSessionTopic(sessionId: number) {
  return getTopic(`certification:session-supervising:${sessionId}`);
}
