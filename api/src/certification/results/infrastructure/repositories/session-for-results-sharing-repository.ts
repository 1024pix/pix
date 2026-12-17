import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { SessionForResultsSharing } from '../../domain/read-models/SessionForResultsSharing.ts';

export async function get(sessionId: number): Promise<SessionForResultsSharing | null> {
  const knexConn = DomainTransaction.getConnection();
  const sessionDTO = await knexConn('sessions')
    .select('id', 'date', 'time', 'certificationCenter')
    .where('id', sessionId)
    .first<ConstructorParameters<typeof SessionForResultsSharing>[0] | undefined>();
  if (!sessionDTO) {
    return null;
  }
  return new SessionForResultsSharing(sessionDTO);
}

export async function findPublishedSessionIds({ sessionIds }: { sessionIds: number[] }): Promise<number[]> {
  const knexConn = DomainTransaction.getConnection();
  return knexConn('sessions').whereIn('id', sessionIds).whereNotNull('publishedAt').pluck('id');
}

export async function flagResultsAsSentToPrescriber({
  sessionId,
  resultsSentToPrescriberAt,
}: {
  sessionId: number;
  resultsSentToPrescriberAt: Date;
}): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('sessions').where({ id: sessionId }).update({ resultsSentToPrescriberAt });
}
