import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import type { EventName } from '../../domain/constants/event-names.ts';
import { CertificationEvent } from '../../domain/models/CertificationEvent.ts';
import * as eventRepository from '../../infrastructure/repositories/event-repository.ts';

export type CertificationEventDTO = {
  name: EventName;
  candidateId: number;
  createdAt: Date;
  metadata: object | null;
};

type Dependencies = {
  eventRepository: Pick<typeof eventRepository, 'push'>;
  featureToggles: { get: (name: string) => Promise<boolean> };
};

/**
 * Event logging is best effort: events are written after the commit of the current transaction, if any,
 * and a failure is logged without ever impacting the caller.
 */
export async function pushEvents({
  events,
  dependencies = { eventRepository, featureToggles },
}: {
  events: CertificationEventDTO[];
  dependencies?: Dependencies;
}): Promise<void> {
  if (events.length === 0) {
    return;
  }
  await DomainTransaction.addSuccessHandler(() => persistEvents({ events, dependencies }));
}

async function persistEvents({
  events,
  dependencies,
}: {
  events: CertificationEventDTO[];
  dependencies: Dependencies;
}): Promise<void> {
  try {
    const isEventSourcingCertificationEnabled = await dependencies.featureToggles.get(
      'isEventSourcingCertificationEnabled',
    );
    if (!isEventSourcingCertificationEnabled) {
      return;
    }
    await dependencies.eventRepository.push(
      events.map(
        (event) =>
          new CertificationEvent({
            name: event.name,
            candidateId: event.candidateId,
            createdAt: event.createdAt,
            metadata: event.metadata,
          }),
      ),
    );
  } catch (error) {
    logger.warn(
      {
        event: 'certification-events-push',
        error,
      },
      `Error while pushing certification events ${events.map(({ name, candidateId }) => `${name}:${candidateId}`).join(', ')}`,
    );
  }
}
