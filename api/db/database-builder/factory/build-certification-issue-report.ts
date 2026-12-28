import { databaseBuffer } from '../database-buffer.ts';
import { buildCertificationCourse } from './build-certification-course.js';
import { buildIssueReportCategory } from './build-issue-report-category.js';

type CertificationIssueReportRow = {
  id: number;
  certificationCourseId: number | null;
  categoryId: number | null;
  category?: string | null;
  description: string | null;
  subcategory: string | null;
  questionNumber: number | null;
  hasBeenAutomaticallyResolved: boolean | null;
  resolvedAt: Date | null;
  resolution: string | null;
  liveAlertId: number | null;
};

export function buildCertificationIssueReport({
  id = databaseBuffer.getNextId(),
  certificationCourseId = buildCertificationCourse().id,
  categoryId = buildIssueReportCategory().id,
  category,
  description = 'Une super description',
  subcategory = null,
  hasBeenAutomaticallyResolved = null,
  questionNumber = null,
  resolvedAt = null,
  resolution = null,
  liveAlertId = null,
}: Partial<CertificationIssueReportRow> = {}): CertificationIssueReportRow {
  const values = {
    id,
    certificationCourseId,
    categoryId,
    category,
    description,
    subcategory,
    questionNumber,
    hasBeenAutomaticallyResolved,
    resolvedAt,
    resolution,
    liveAlertId,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'certification-issue-reports',
    values,
  });
}
