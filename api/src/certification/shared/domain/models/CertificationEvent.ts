import type { EventName } from '../constants/event-names.ts';

export class CertificationEvent {
  name: EventName;
  candidateId: number;
  createdAt: Date;
  metadata: object | null;

  constructor({
    name,
    candidateId,
    createdAt,
    metadata,
  }: {
    name: EventName;
    candidateId: number;
    createdAt: Date;
    metadata: object | null;
  }) {
    this.name = name;
    this.candidateId = candidateId;
    this.createdAt = createdAt;
    this.metadata = metadata;
  }
}
