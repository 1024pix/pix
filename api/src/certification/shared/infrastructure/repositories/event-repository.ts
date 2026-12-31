import type { Knex } from 'knex';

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
  const query = knexConn.batchInsert('certification_events', eventDTOs);
  if (knexConn.isTransaction) {
    await query.transacting(knexConn as Knex.Transaction);
  } else {
    await query;
  }
}
