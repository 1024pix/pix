import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationIssueReport } from '../../../shared/domain/models/CertificationIssueReport.js';
import { SessionAlreadyFinalizedError } from '../errors.js';
import { type CertificationCourse } from '../models/CertificationCourse.ts';
import { type Session } from '../models/Session.ts';

type CertificationIssueReportDTO = {
  certificationCourseId: number;
  category: string;
  description?: string;
  subcategory?: string;
  questionNumber?: number;
};

type CertificationCourseRepository = {
  get: (params: { id: number }) => Promise<CertificationCourse | null>;
};

type SessionRepository = {
  get: (params: { id: number }) => Promise<Session | null>;
};

type CertificationIssueReportRepository = {
  save: (params: { certificationIssueReport: CertificationIssueReport }) => Promise<CertificationIssueReport>;
};

type IssueReportCategoryRepository = {
  get: (params: { name: string }) => Promise<{ id: number }>;
};

export async function saveCertificationIssueReport({
  certificationIssueReportDTO,
  certificationCourseRepository,
  sessionRepository,
  certificationIssueReportRepository,
  issueReportCategoryRepository,
}: {
  certificationIssueReportDTO: CertificationIssueReportDTO;
  certificationCourseRepository: CertificationCourseRepository;
  sessionRepository: SessionRepository;
  certificationIssueReportRepository: CertificationIssueReportRepository;
  issueReportCategoryRepository: IssueReportCategoryRepository;
}): Promise<CertificationIssueReport> {
  const { certificationCourseId } = certificationIssueReportDTO;
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  const session = await sessionRepository.get({ id: certificationCourse.sessionId });
  if (!session) {
    throw new NotFoundError(`Session of id ${certificationCourse.sessionId} does not exist.`);
  }
  if (session.isFinalized) {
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
