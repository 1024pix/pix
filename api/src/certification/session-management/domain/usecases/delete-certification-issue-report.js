/**
 * @typedef {import('./index.js').CertificationIssueReportRepository} CertificationIssueReportRepository
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').SessionManagementRepository} SessionManagementRepository
 */
import { ForbiddenAccess, NotFoundError } from '../../../../shared/domain/errors.js';

/**
 * @param {object} params
 * @param {number} params.certificationIssueReportId
 * @param {CertificationIssueReportRepository} params.certificationIssueReportRepository
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {SessionManagementRepository} params.sessionManagementRepository
 */
export async function deleteCertificationIssueReport({
  certificationIssueReportId,
  certificationIssueReportRepository,
  certificationCourseRepository,
  sessionManagementRepository,
}) {
  const certificationIssueReport = await certificationIssueReportRepository.get({ id: certificationIssueReportId });

  const certificationCourse = await certificationCourseRepository.get({
    id: certificationIssueReport.certificationCourseId,
  });
  if (!certificationCourse) {
    throw new NotFoundError(
      `Certification course of id ${certificationIssueReport.certificationCourseId} does not exist.`,
    );
  }

  const isFinalized = await sessionManagementRepository.isFinalized({ id: certificationCourse.sessionId });
  if (isFinalized) {
    throw new ForbiddenAccess('Certification issue report deletion forbidden');
  }

  return certificationIssueReportRepository.remove({ id: certificationIssueReportId });
}
