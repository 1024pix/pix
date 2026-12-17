import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { ResultRecipient } from '../../domain/read-models/ResultRecipient.ts';

type Row = { email: string };

export async function findBySession({ sessionId }: { sessionId: number }): Promise<ResultRecipient[]> {
  const knexConn = DomainTransaction.getConnection();
  const rows = await knexConn('user_certification_results')
    .distinct<Row[]>(knexConn.raw('LOWER(??) AS email', ['certification-candidates.resultRecipientEmail']))
    .join('certification-courses', 'certification-courses.id', 'user_certification_results.certificationCourseId')
    .join('certification-candidates', 'certification-candidates.id', 'certification-courses.candidateId')
    .where('user_certification_results.sessionId', sessionId)
    .whereNotNull('certification-candidates.resultRecipientEmail')
    .orderBy('email');
  return rows.map(({ email }) => new ResultRecipient({ email }));
}

export async function findCleaReferersBySession({ sessionId }: { sessionId: number }): Promise<ResultRecipient[]> {
  const knexConn = DomainTransaction.getConnection();
  const rows = await knexConn('sessions')
    .select<Row[]>('users.email')
    .join(
      'certification-center-memberships',
      'certification-center-memberships.certificationCenterId',
      'sessions.certificationCenterId',
    )
    .join('users', 'users.id', 'certification-center-memberships.userId')
    .where('sessions.id', sessionId)
    .where('certification-center-memberships.isReferer', true)
    .whereNull('certification-center-memberships.disabledAt')
    .orderBy('users.email');
  return rows.map(({ email }) => new ResultRecipient({ email }));
}
