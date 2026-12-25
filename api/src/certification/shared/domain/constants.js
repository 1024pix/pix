export const UNCERTIFIED_LEVEL = -1;

export const ABORT_REASONS = {
  CANDIDATE: 'candidate',
  TECHNICAL: 'technical',
};

// Same as the shared Assessment states, without "aborted" which cannot happen for a certification
export const CERTIFICATION_ASSESSMENT_STATES = Object.freeze({
  COMPLETED: 'completed',
  STARTED: 'started',
  ENDED_BY_INVIGILATOR: 'endedByInvigilator',
  ENDED_DUE_TO_FINALIZATION: 'endedDueToFinalization',
  ENDED_DUE_TO_DURATION_EXCEEDED: 'endedDueToDurationExceeded',
});

export const MAXIMAL_CERTIFICATION_DURATION_IN_MS = 24 * 60 * 60 * 1000;

export const SESSION_STATUSES = Object.freeze({
  CREATED: 'created',
  TO_FINALIZE: 'to_finalize',
  FINALIZED: 'finalized',
  IN_PROCESS: 'in_process',
  PROCESSED: 'processed',
});

export const BILLING_MODES = Object.freeze({
  FREE: 'FREE',
  PAID: 'PAID',
  PREPAID: 'PREPAID',
});

export const SUBSCRIPTION_TYPES = Object.freeze({
  CORE: 'CORE',
  COMPLEMENTARY: 'COMPLEMENTARY',
});

export const DEFAULT_PROBABILITY_TO_PICK_CHALLENGE = 51;
export const DEFAULT_SESSION_DURATION_MINUTES = 105;
export const DEFAULT_MINIMUM_ANSWERS_REQUIRED_TO_VALIDATE_A_CERTIFICATION = 20;
export const MINIMUM_REPRODUCIBILITY_RATE_TO_BE_CERTIFIED = 50;
