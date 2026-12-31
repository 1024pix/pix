import { Event } from '../../../../../../src/certification/shared/domain/models/Event.ts';

export function buildEvent({
  id = 1,
  name = 'FooHappened',
  candidateId = 123,
  createdAt = new Date('1990-04-01'),
  metadata = { foo: 'bar' },
}: {
  id?: number | null;
  name?: string;
  candidateId?: number;
  createdAt?: Date;
  metadata?: object;
} = {}): Event {
  return new Event({
    id,
    name,
    candidateId,
    createdAt,
    metadata,
  });
}
