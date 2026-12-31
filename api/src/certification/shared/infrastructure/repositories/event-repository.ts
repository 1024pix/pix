import type { Knex } from 'knex';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import type { Event } from '../../domain/models/Event.ts';

export async function push(events: Event[]): Promise<void> {
  const isEventSourcingCertificationEnabled = (await featureToggles.get(
    'isEventSourcingCertificationEnabled',
  )) as boolean;
  if (isEventSourcingCertificationEnabled) {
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
}
