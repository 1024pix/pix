import {
  CertificationCourse,
  type CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';

export function buildCertificationCourse({
  id = 456,
  sessionId = 123,
  version = 3,
  abortReason = null,
  isRejectedForFraud = false,
  assessmentId = 789,
  assessmentState = Assessment.states.STARTED,
}: Partial<CertificationCourseProps> = {}): CertificationCourse {
  return new CertificationCourse({
    id,
    sessionId,
    version,
    abortReason,
    isRejectedForFraud,
    assessmentId,
    assessmentState,
  });
}
