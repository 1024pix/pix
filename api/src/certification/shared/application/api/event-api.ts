import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { Event } from '../../domain/models/Event.ts';
import * as eventRepository from '../../infrastructure/repositories/event-repository.ts';

export type EventDTO = {
  name: string;
  candidateId: number;
  createdAt: Date;
  metadata: object;
};

export async function pushEvents(dtoEvents: EventDTO[]): Promise<void> {
  const events: Event[] = [];
  for (const dtoEvent of dtoEvents) {
    const event = new Event({
      id: null,
      ...dtoEvent,
    });
    events.push(event);
  }
  if (events.length === 0) {
    return;
  }
  try {
    await eventRepository.push(events);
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
