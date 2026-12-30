import { usecases } from '../domain/usecases/index.js';
import * as certificationIssueReportSerializer from '../infrastructure/serializers/certification-issue-report-serializer.js';

async function saveCertificationIssueReport(request, h) {
  const certificationIssueReportDTO = certificationIssueReportSerializer.deserialize(request);
  const certificationIssueReportSaved = await usecases.saveCertificationIssueReport({ certificationIssueReportDTO });

  return h.response(certificationIssueReportSerializer.serialize(certificationIssueReportSaved)).created();
}

export const certificationReportController = { saveCertificationIssueReport };
