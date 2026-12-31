export class Event {
  id: number | null;
  name: string;
  candidateId: number;
  createdAt: Date;
  metadata: object | null;

  constructor({
    id,
    name,
    candidateId,
    createdAt,
    metadata,
  }: {
    id?: number | null;
    name: string;
    candidateId: number;
    createdAt?: Date;
    metadata?: object | null;
  }) {
    this.id = id ?? null;
    this.name = name;
    this.candidateId = candidateId;
    this.createdAt = createdAt ?? new Date();
    this.metadata = metadata ?? null;
  }
}
