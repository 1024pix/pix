import { CertificationCourse } from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';

export function buildCertificationCourse({
  id = 456,
  sessionId = 123,
  version = 3,
  updatedAt = new Date(),
  abortReason = null,
  isRejectedForFraud = false,
  assessmentId = 789,
  assessmentState = Assessment.states.STARTED,
} = {}) {
  return new CertificationCourse({
    id,
    sessionId,
    version,
    updatedAt,
    abortReason,
    isRejectedForFraud,
    assessmentId,
    assessmentState,
  });
}
