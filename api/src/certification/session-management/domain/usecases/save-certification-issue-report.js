/**
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').CertificationIssueReportRepository} CertificationIssueReportRepository
 * @typedef {import('./index.js').IssueReportCategoryRepository} IssueReportCategoryRepository
 * @typedef {import('./index.js').SessionManagementRepository} SessionManagementRepository
 */
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationIssueReport } from '../../../shared/domain/models/CertificationIssueReport.js';
import { SessionAlreadyFinalizedError } from '../errors.js';

/**
 * @param {object} params
 * @param {object} params.certificationIssueReportDTO
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {CertificationIssueReportRepository} params.certificationIssueReportRepository
 * @param {IssueReportCategoryRepository} params.issueReportCategoryRepository
 * @param {SessionManagementRepository} params.sessionManagementRepository
 */
export async function saveCertificationIssueReport({
  certificationIssueReportDTO,
  certificationCourseRepository,
  certificationIssueReportRepository,
  issueReportCategoryRepository,
  sessionManagementRepository,
}) {
  const { certificationCourseId } = certificationIssueReportDTO;
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  const isFinalized = await sessionManagementRepository.isFinalized({ id: certificationCourse.sessionId });
  if (isFinalized) {
    throw new SessionAlreadyFinalizedError('Cannot add an issue report to a finalized session.');
  }

  const issueReportCategoryName = certificationIssueReportDTO.subcategory ?? certificationIssueReportDTO.category;

  const issueReportCategory = await issueReportCategoryRepository.get({ name: issueReportCategoryName });

  const certificationIssueReport = CertificationIssueReport.create({
    ...certificationIssueReportDTO,
    categoryId: issueReportCategory.id,
  });

  return certificationIssueReportRepository.save({ certificationIssueReport });
}
