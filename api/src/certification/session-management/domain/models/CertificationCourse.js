import { Assessment } from '../../../../shared/domain/models/Assessment.js';
import { ABORT_REASONS } from '../../../shared/domain/constants/abort-reasons.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';

export class CertificationCourse {
  constructor({ id, sessionId, version, updatedAt, abortReason, isRejectedForFraud, assessmentId, assessmentState }) {
    this.id = id;
    this.sessionId = sessionId;
    this.version = version;
    this.updatedAt = updatedAt;
    this.abortReason = abortReason;
    this.isRejectedForFraud = isRejectedForFraud;
    this.assessmentId = assessmentId;
    this.assessmentState = assessmentState;
  }

  finalize({ finalizedAt, certificationReport }) {
    this.updatedAt = finalizedAt;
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
    this.updatedAt = new Date();
  }

  rejectForFraud() {
    this.isRejectedForFraud = true;
    this.updatedAt = new Date();
  }

  unrejectForFraud() {
    this.isRejectedForFraud = false;
    this.updatedAt = new Date();
  }

  endDueToFinalization() {
    if (this.assessmentState === Assessment.states.STARTED) {
      this.assessmentState = Assessment.states.ENDED_DUE_TO_FINALIZATION;
      this.updatedAt = new Date();
    }
  }
}
