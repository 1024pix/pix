/**
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').SessionManagementRepository} SessionManagementRepository
 * @typedef {import('./index.js').SessionRepository} SessionRepository
 */
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { SessionAlreadyFinalizedError } from '../errors.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {string} params.abortReason
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {SessionManagementRepository} params.sessionManagementRepository
 * @param {SessionRepository} params.sessionRepository
 */
export async function abortCertificationCourse({
  certificationCourseId,
  abortReason,
  certificationCourseRepository,
  sessionManagementRepository,
  sessionRepository,
}) {
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  const isFinalized = await sessionManagementRepository.isFinalized({ id: certificationCourse.sessionId });
  if (isFinalized) {
    throw new SessionAlreadyFinalizedError('Cannot abort a certification course of a finalized session.');
  }

  certificationCourse.abort(abortReason);

  await sessionRepository.saveCertification({ certificationCourse });
}
