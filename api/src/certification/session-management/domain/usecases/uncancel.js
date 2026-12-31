/**
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').CertificationEvaluationRepository} CertificationEvaluationRepository
 * @typedef {import('./index.js').SessionManagementRepository} SessionManagementRepository
 * @typedef {import('./index.js').EventAdapter} EventAdapter
 */

import { NotFinalizedSessionError, NotFoundError } from '../../../../shared/domain/errors.js';
import CertificationUncancelled from '../../../../shared/domain/events/deprecated/CertificationUncancelled.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {number} params.juryId
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {CertificationEvaluationRepository} params.certificationEvaluationRepository
 * @param {SessionManagementRepository} params.sessionManagementRepository
 * @param {EventAdapter} params.eventAdapter
 */
export async function uncancel({
  certificationCourseId,
  juryId,
  certificationCourseRepository,
  certificationEvaluationRepository,
  sessionManagementRepository,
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

  const event = new CertificationUncancelled({
    certificationCourseId: certificationCourse.id,
    juryId,
  });

  if (certificationCourse.isV3) {
    await certificationEvaluationRepository.rescoreV3Certification({ event });
  }

  if (certificationCourse.isV2) {
    await certificationEvaluationRepository.rescoreV2Certification({ event });
  }

  await eventAdapter.onCertificationUncancelled({ candidateId: certificationCourse.candidateId, juryId });
}
