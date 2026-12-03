import {
  CertificationCourse,
  type CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import { CERTIFICATION_ASSESSMENT_STATES } from '../../../../../../src/certification/shared/domain/constants.js';

export function buildCertificationCourse({
  id = 456,
  sessionId = 123,
  version = 3,
  abortReason = null,
  isRejectedForFraud = false,
  assessmentId = 789,
  assessmentState = CERTIFICATION_ASSESSMENT_STATES.STARTED,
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
