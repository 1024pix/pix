import {
  EVENT_NAMES,
  type EventName,
} from '../../../../../../src/certification/shared/domain/constants/event-names.ts';
import { CertificationEvent } from '../../../../../../src/certification/shared/domain/models/CertificationEvent.ts';

export function buildCertificationEvent({
  name = EVENT_NAMES.CANDIDATE_ENROLLED_INDIVIDUAL,
  candidateId = 123,
  createdAt = new Date('1990-04-01'),
  metadata = { foo: 'bar' },
}: {
  name?: EventName;
  candidateId?: number;
  createdAt?: Date;
  metadata?: object | null;
} = {}): CertificationEvent {
  return new CertificationEvent({ name, candidateId, createdAt, metadata });
}
