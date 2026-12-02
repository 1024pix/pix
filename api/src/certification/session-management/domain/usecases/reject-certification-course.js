/**
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').SessionRepository} SessionRepository
 * @typedef {import('./index.js').CourseAssessmentResultRepository} CourseAssessmentResultRepository
 * @typedef {import('./index.js').CertificationEvaluationRepository} CertificationEvaluationRepository
 */
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationCourseRejected } from '../events/CertificationCourseRejected.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {number} params.juryId
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {SessionRepository} params.sessionRepository
 * @param {CourseAssessmentResultRepository} params.courseAssessmentResultRepository
 * @param {CertificationEvaluationRepository} params.certificationEvaluationRepository
 */
export async function rejectCertificationCourse({
  certificationCourseId,
  juryId,
  certificationCourseRepository,
  sessionRepository,
  courseAssessmentResultRepository,
  certificationEvaluationRepository,
}) {
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  const latestAssessmentResult = await courseAssessmentResultRepository.getLatestAssessmentResult({
    certificationCourseId,
  });
  if (!latestAssessmentResult) {
    throw new NotFoundError('No assessment result found');
  }

  certificationCourse.rejectForFraud();
  await sessionRepository.saveCertification({ certificationCourse });

  const event = new CertificationCourseRejected({ certificationCourseId, juryId });

  if (certificationCourse.isV3) {
    return certificationEvaluationRepository.rescoreV3Certification({ event });
  }

  if (certificationCourse.isV2) {
    return certificationEvaluationRepository.rescoreV2Certification({ event });
  }
}
