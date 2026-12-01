import { ForbiddenAccess } from '../../../../shared/domain/errors.js';

export async function deleteCertificationIssueReport({
  certificationIssueReportId,
  sharedCertificationCourseRepository,
  certificationIssueReportRepository,
  sessionManagementRepository,
}) {
  const certificationIssueReport = await certificationIssueReportRepository.get({ id: certificationIssueReportId });
  const sessionId = await sharedCertificationCourseRepository.getSessionId({
    id: certificationIssueReport.certificationCourseId,
  });
  const isFinalized = await sessionManagementRepository.isFinalized({ id: sessionId });

  if (isFinalized) {
    throw new ForbiddenAccess('Certification issue report deletion forbidden');
  }

  return certificationIssueReportRepository.remove({ id: certificationIssueReportId });
}
