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

export async function pushEvents({
  events,
  dependencies = { eventRepository, featureToggles },
}: {
  events: CertificationEventDTO[];
  dependencies?: {
    eventRepository: Pick<typeof eventRepository, 'push'>;
    featureToggles: { get: (name: string) => Promise<boolean> };
  };
}): Promise<void> {
  if (events.length === 0) {
    return;
  }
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
