import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { getTopic } from '../../../../shared/infrastructure/pubsub.js';
import { child } from '../../../../shared/infrastructure/utils/logger.js';

const logger = child('certification:supervising-events', { event: 'supervising-events' }, {});

/*
 * The notify functions tell the invigilators that something changed in their session.
 *
 * They only send a signal, invigilators then fetch the up-to-date session: call them after the transaction is
 * committed. A failure must never prevent the candidate from going on, so it is only logged.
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

    notifySessionChanged({ sessionId: certificationCourse.sessionId });
  } catch (err) {
    logger.error({ err, assessmentId }, 'Could not notify invigilators');
  }
}

export async function notifyCandidateChanged({ candidateId }: { candidateId: number }): Promise<void> {
  try {
    const knexConn = DomainTransaction.getConnection();
    const candidate = await knexConn('certification-candidates')
      .select('sessionId')
      .where({ id: candidateId })
      .first<{ sessionId: number } | undefined>();

    if (!candidate) return;

    notifySessionChanged({ sessionId: candidate.sessionId });
  } catch (err) {
    logger.error({ err, candidateId }, 'Could not notify invigilators');
  }
}

export function notifySessionChanged({ sessionId }: { sessionId: number }): void {
  try {
    _getSessionTopic(sessionId).publish({ type: 'session-updated' });
  } catch (err) {
    logger.error({ err, sessionId }, 'Could not notify invigilators');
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
