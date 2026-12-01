export async function abortCertificationCourse({ sharedCertificationCourseRepository, certificationCourseId, abortReason }) {
  const certificationCourse = await sharedCertificationCourseRepository.get({ id: certificationCourseId });
  certificationCourse.abort(abortReason);
  await sharedCertificationCourseRepository.update({ certificationCourse });
}
