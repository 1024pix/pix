import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { CertificationEvent } from '../../domain/models/CertificationEvent.ts';

export async function push(events: CertificationEvent[]): Promise<void> {
  const eventDTOs = events.map((event) => ({
    eventName: event.name,
    candidateId: event.candidateId,
    createdAt: event.createdAt,
    metadata: JSON.stringify(event.metadata),
  }));
  const knexConn = DomainTransaction.getConnection();
  await knexConn.batchInsert('certification_events', eventDTOs);
}
