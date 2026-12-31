/**
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').SessionRepository} SessionRepository
 * @typedef {import('./index.js').CertificationEvaluationRepository} CertificationEvaluationRepository
 * @typedef {import('./index.js').EventAdapter} EventAdapter
 */
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationCourseUnrejected } from '../../../../shared/domain/events/deprecated/CertificationCourseUnrejected.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {number} params.juryId
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {SessionRepository} params.sessionRepository
 * @param {CertificationEvaluationRepository} params.certificationEvaluationRepository
 * @param {EventAdapter} params.eventAdapter
 */
export async function unrejectCertificationCourse({
  certificationCourseId,
  juryId,
  certificationCourseRepository,
  sessionRepository,
  certificationEvaluationRepository,
  eventAdapter,
}) {
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  certificationCourse.unrejectForFraud();
  await sessionRepository.saveCertification({ certificationCourse });

  const event = new CertificationCourseUnrejected({ certificationCourseId, juryId });

  if (certificationCourse.isV3) {
    await certificationEvaluationRepository.rescoreV3Certification({ event });
  }

  if (certificationCourse.isV2) {
    await certificationEvaluationRepository.rescoreV2Certification({ event });
  }

  await eventAdapter.onCertificationUnrejected({ candidateId: certificationCourse.candidateId, juryId });
}
