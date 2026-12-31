/**
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').SessionManagementRepository} SessionManagementRepository
 * @typedef {import('./index.js').CertificationEvaluationRepository} CertificationEvaluationRepository
 * @typedef {import('./index.js').CourseAssessmentResultRepository} CourseAssessmentResultRepository
 * @typedef {import('./index.js').EventAdapter} EventAdapter
 */

import { NotFinalizedSessionError } from '../../../../shared/domain/errors.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import CertificationCancelled from '../../../../shared/domain/events/deprecated/CertificationCancelled.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {number} params.juryId
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {SessionManagementRepository} params.sessionManagementRepository
 * @param {CertificationEvaluationRepository} params.certificationEvaluationRepository
 * @param {CourseAssessmentResultRepository} params.courseAssessmentResultRepository
 * @param {EventAdapter} params.eventAdapter
 */
export async function cancel({
  certificationCourseId,
  juryId,
  certificationCourseRepository,
  sessionManagementRepository,
  certificationEvaluationRepository,
  courseAssessmentResultRepository,
  eventAdapter,
}) {
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  const isSessionFinalized = await sessionManagementRepository.isFinalized({ id: certificationCourse.sessionId });
  if (!isSessionFinalized) {
    throw new NotFinalizedSessionError();
  }

  const latestAssessmentResult = await courseAssessmentResultRepository.getLatestAssessmentResult({
    certificationCourseId,
  });
  if (!latestAssessmentResult) {
    throw new NotFoundError('No assessment result found');
  }

  const event = new CertificationCancelled({
    certificationCourseId,
    juryId,
  });

  if (certificationCourse.isV3) {
    await certificationEvaluationRepository.rescoreV3Certification({ event });
  }

  if (certificationCourse.isV2) {
    await certificationEvaluationRepository.rescoreV2Certification({ event });
  }

  await eventAdapter.onCertificationCancelled({ candidateId: certificationCourse.candidateId, juryId });
}
