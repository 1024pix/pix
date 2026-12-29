import { databaseBuffer } from '../database-buffer.ts';

type CertificationCourseLastAssessmentResultRow = {
  certificationCourseId: number;
  lastAssessmentResultId: number;
};

const buildCertificationCourseLastAssessmentResult = function ({
  certificationCourseId,
  lastAssessmentResultId,
}: CertificationCourseLastAssessmentResultRow) {
  const values = {
    certificationCourseId,
    lastAssessmentResultId,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'certification-courses-last-assessment-results',
    values,
  });
};

export { buildCertificationCourseLastAssessmentResult };
