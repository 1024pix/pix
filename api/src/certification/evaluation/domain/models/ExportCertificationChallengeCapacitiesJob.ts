/**
 * The capacity of the candidate after each challenge of a scoring, sent to the
 * data lake by a job so that the scoring does not wait for the upload.
 *
 * The capacities are computed by the scoring and carried by the job: the job
 * computes nothing, and a rescoring sends a new job with its own `scoredAt`.
 */
export type ExportedCertificationChallengeCapacity = {
  certificationChallengeId: number;
  answerId: number | null;
  capacity: number;
};

export class ExportCertificationChallengeCapacitiesJob {
  readonly certificationCourseId: number;
  readonly scoredAt: Date;
  readonly capacities: ExportedCertificationChallengeCapacity[];

  constructor({
    certificationCourseId,
    scoredAt,
    capacities,
  }: {
    certificationCourseId: number;
    scoredAt: Date;
    capacities: ExportedCertificationChallengeCapacity[];
  }) {
    this.certificationCourseId = certificationCourseId;
    this.scoredAt = scoredAt;
    this.capacities = capacities;
  }
}
