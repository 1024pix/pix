import { Assessment } from '../../../../shared/domain/models/Assessment.js';
import { ABORT_REASONS } from '../../../shared/domain/constants/abort-reasons.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';

export class CertificationCourse {
  constructor({ id, sessionId, version, abortReason, isRejectedForFraud, assessmentId, assessmentState }) {
    this.id = id;
    this.sessionId = sessionId;
    this.version = version;
    this.abortReason = abortReason;
    this.isRejectedForFraud = isRejectedForFraud;
    this.assessmentId = assessmentId;
    this.assessmentState = assessmentState;
  }

  finalize({ certificationReport }) {
    if (certificationReport.abortReason && this.assessmentState === Assessment.states.COMPLETED) {
      this.abortReason = null;
    }
  }

  get isV2() {
    return AlgorithmEngineVersion.isV2(this.version);
  }

  get isV3() {
    return AlgorithmEngineVersion.isV3(this.version);
  }

  get isCompleted() {
    return this.assessmentState === Assessment.states.COMPLETED;
  }

  get isAbortReasonCandidateRelated() {
    return this.abortReason === ABORT_REASONS.CANDIDATE;
  }

  get isAbortReasonTechnical() {
    return this.abortReason === ABORT_REASONS.TECHNICAL;
  }

  abort(reason) {
    this.abortReason = reason;
  }

  rejectForFraud() {
    this.isRejectedForFraud = true;
  }

  unrejectForFraud() {
    this.isRejectedForFraud = false;
  }

  endDueToFinalization() {
    if (this.assessmentState === Assessment.states.STARTED) {
      this.assessmentState = Assessment.states.ENDED_DUE_TO_FINALIZATION;
    }
  }
}
