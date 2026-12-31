import { z } from 'zod';

import { EntityValidationError } from '../../../../shared/domain/errors.js';
import { ABORT_REASONS, CERTIFICATION_ASSESSMENT_STATES } from '../../../shared/domain/constants.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';

const CertificationCourseSchema = z.object({
  id: z.number().int(),
  sessionId: z.number().int(),
  candidateId: z.number().int().nullable(),
  version: z.enum({
    V1: AlgorithmEngineVersion.V1,
    V2: AlgorithmEngineVersion.V2,
    V3: AlgorithmEngineVersion.V3,
  }),
  abortReason: z.enum(ABORT_REASONS).nullable(),
  isRejectedForFraud: z.boolean(),
  assessmentId: z.number().int(),
  assessmentState: z.enum(CERTIFICATION_ASSESSMENT_STATES),
});

export type CertificationCourseProps = z.infer<typeof CertificationCourseSchema>;

type CertificationReport = {
  abortReason: string | null;
};

export class CertificationCourse {
  readonly id: CertificationCourseProps['id'];
  readonly sessionId: CertificationCourseProps['sessionId'];
  readonly candidateId: CertificationCourseProps['candidateId'];
  readonly version: CertificationCourseProps['version'];
  abortReason: CertificationCourseProps['abortReason'];
  isRejectedForFraud: CertificationCourseProps['isRejectedForFraud'];
  readonly assessmentId: CertificationCourseProps['assessmentId'];
  assessmentState: CertificationCourseProps['assessmentState'];

  constructor({
    id,
    sessionId,
    candidateId,
    version,
    abortReason,
    isRejectedForFraud,
    assessmentId,
    assessmentState,
  }: CertificationCourseProps) {
    this.id = id;
    this.sessionId = sessionId;
    this.candidateId = candidateId;
    this.version = version;
    this.abortReason = abortReason;
    this.isRejectedForFraud = isRejectedForFraud;
    this.assessmentId = assessmentId;
    this.assessmentState = assessmentState;
  }

  finalize({ certificationReport }: { certificationReport?: CertificationReport }): void {
    if (this.isCompleted) {
      this.abortReason = null;
    } else if (certificationReport) {
      this.abortReason = certificationReport.abortReason;
    }
    if (this.assessmentState === CERTIFICATION_ASSESSMENT_STATES.STARTED) {
      this.assessmentState = CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_FINALIZATION;
    }
    this.validate();
  }

  get isV2(): boolean {
    return AlgorithmEngineVersion.isV2(this.version);
  }

  get isV3(): boolean {
    return AlgorithmEngineVersion.isV3(this.version);
  }

  get isCompleted(): boolean {
    return this.assessmentState === CERTIFICATION_ASSESSMENT_STATES.COMPLETED;
  }

  get isAbortReasonCandidateRelated(): boolean {
    return this.abortReason === ABORT_REASONS.CANDIDATE;
  }

  get isAbortReasonTechnical(): boolean {
    return this.abortReason === ABORT_REASONS.TECHNICAL;
  }

  rejectForFraud(): void {
    this.isRejectedForFraud = true;
    this.validate();
  }

  unrejectForFraud(): void {
    this.isRejectedForFraud = false;
    this.validate();
  }

  private validate(): void {
    const result = CertificationCourseSchema.safeParse({
      id: this.id,
      sessionId: this.sessionId,
      candidateId: this.candidateId,
      version: this.version,
      abortReason: this.abortReason,
      isRejectedForFraud: this.isRejectedForFraud,
      assessmentId: this.assessmentId,
      assessmentState: this.assessmentState,
    });

    if (!result.success) {
      throw new EntityValidationError({
        invalidAttributes: result.error.issues.map((issue) => ({
          attribute: String(issue.path[0]),
          message: issue.message,
        })),
      });
    }
  }
}
