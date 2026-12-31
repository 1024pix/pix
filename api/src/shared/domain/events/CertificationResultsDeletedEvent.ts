import type { UUID } from 'node:crypto';

export type DeletedCertificationResult = {
  certificationResultId: UUID;
  certificationCourseId: number | null;
};

export type CertificationResultsDeletedEventProps = {
  sessionId: number;
  deletedAt: Date;
  deletedCertificationResults: DeletedCertificationResult[];
};

export class CertificationResultsDeletedEvent {
  #sessionId: number;
  #deletedAt: Date;
  #deletedCertificationResults: DeletedCertificationResult[];

  constructor({ sessionId, deletedAt, deletedCertificationResults }: CertificationResultsDeletedEventProps) {
    this.#sessionId = sessionId;
    this.#deletedAt = deletedAt;
    this.#deletedCertificationResults = deletedCertificationResults;
  }

  static get eventName() {
    return 'certification-results.deleted';
  }

  get eventName() {
    return CertificationResultsDeletedEvent.eventName;
  }

  get payload() {
    return {
      sessionId: this.#sessionId,
      deletedAt: this.#deletedAt,
      deletedCertificationResults: this.#deletedCertificationResults,
    };
  }
}
