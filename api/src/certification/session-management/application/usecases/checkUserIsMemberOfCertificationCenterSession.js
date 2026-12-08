import * as certificationCourseRepository from '../../infrastructure/repositories/certification-course-repository.ts';
import * as sessionRepository from '../../infrastructure/repositories/session-management-repository.js';

export async function execute({
  userId,
  certificationCourseId,
  dependencies = { certificationCourseRepository, sessionRepository },
}) {
  const certificationCourse = await dependencies.certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    return false;
  }

  return dependencies.sessionRepository.doesUserHaveCertificationCenterMembershipForSession({
    userId,
    sessionId: certificationCourse.sessionId,
  });
}
