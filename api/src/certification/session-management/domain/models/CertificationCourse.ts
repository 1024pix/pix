import { Assessment } from '../../../../shared/domain/models/Assessment.js';
import { ABORT_REASONS } from '../../../shared/domain/constants/abort-reasons.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';

export type CertificationCourseProps = {
  id: number;
  sessionId: number;
  version: number;
  abortReason: string | null;
  isRejectedForFraud: boolean;
  assessmentId: number;
  assessmentState: string;
};

type CertificationReport = {
  abortReason: string | null;
};

export class CertificationCourse {
  readonly id: number;
  readonly sessionId: number;
  readonly version: number;
  abortReason: string | null;
  isRejectedForFraud: boolean;
  readonly assessmentId: number;
  assessmentState: string;

  constructor({
    id,
    sessionId,
    version,
    abortReason,
    isRejectedForFraud,
    assessmentId,
    assessmentState,
  }: CertificationCourseProps) {
    this.id = id;
    this.sessionId = sessionId;
    this.version = version;
    this.abortReason = abortReason;
    this.isRejectedForFraud = isRejectedForFraud;
    this.assessmentId = assessmentId;
    this.assessmentState = assessmentState;
  }

  finalize({ certificationReport }: { certificationReport: CertificationReport }): void {
    if (certificationReport.abortReason && this.assessmentState === Assessment.states.COMPLETED) {
      this.abortReason = null;
    }
  }

  get isV2(): boolean {
    return AlgorithmEngineVersion.isV2(this.version);
  }

  get isV3(): boolean {
    return AlgorithmEngineVersion.isV3(this.version);
  }

  get isCompleted(): boolean {
    return this.assessmentState === Assessment.states.COMPLETED;
  }

  get isAbortReasonCandidateRelated(): boolean {
    return this.abortReason === ABORT_REASONS.CANDIDATE;
  }

  get isAbortReasonTechnical(): boolean {
    return this.abortReason === ABORT_REASONS.TECHNICAL;
  }

  abort(reason: string): void {
    this.abortReason = reason;
  }

  rejectForFraud(): void {
    this.isRejectedForFraud = true;
  }

  unrejectForFraud(): void {
    this.isRejectedForFraud = false;
  }

  endDueToFinalization(): void {
    if (this.assessmentState === Assessment.states.STARTED) {
      this.assessmentState = Assessment.states.ENDED_DUE_TO_FINALIZATION;
    }
  }
}
