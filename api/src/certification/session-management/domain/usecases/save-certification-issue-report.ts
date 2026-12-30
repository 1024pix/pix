import { CertificationIssueReport } from '../../../shared/domain/models/CertificationIssueReport.js';

type CertificationIssueReportDTO = {
  certificationCourseId: number;
  category: string;
  description?: string;
  subcategory?: string;
  questionNumber?: number;
};

type CertificationIssueReportRepository = {
  save: (params: { certificationIssueReport: CertificationIssueReport }) => Promise<CertificationIssueReport>;
};

type IssueReportCategoryRepository = {
  get: (params: { name: string }) => Promise<{ id: number }>;
};

export async function saveCertificationIssueReport({
  certificationIssueReportDTO,
  certificationIssueReportRepository,
  issueReportCategoryRepository,
}: {
  certificationIssueReportDTO: CertificationIssueReportDTO;
  certificationIssueReportRepository: CertificationIssueReportRepository;
  issueReportCategoryRepository: IssueReportCategoryRepository;
}): Promise<CertificationIssueReport> {
  const issueReportCategoryName = certificationIssueReportDTO.subcategory ?? certificationIssueReportDTO.category;

  const issueReportCategory = await issueReportCategoryRepository.get({ name: issueReportCategoryName });

  const certificationIssueReport = CertificationIssueReport.create({
    ...certificationIssueReportDTO,
    categoryId: issueReportCategory.id,
  });

  return certificationIssueReportRepository.save({ certificationIssueReport });
}
