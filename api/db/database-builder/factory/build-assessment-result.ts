import { AssessmentResult } from '../../../src/shared/domain/models/AssessmentResult.js';
import { databaseBuffer } from '../database-buffer.ts';
import { buildAssessment } from './build-assessment.js';
import { buildCertificationCourseLastAssessmentResult } from './build-certification-course-last-assessment-result.ts';
import { buildUser } from './build-user.js';

type AssessmentResultAttributes = {
  id?: number;
  pixScore?: number | null;
  reproducibilityRate?: number | null;
  level?: number | null;
  status?: string;
  emitter?: string | null;
  commentByAutoJury?: string | null;
  commentByJury?: string | null;
  commentForCandidate?: string | null;
  commentForOrganization?: string | null;
  juryId?: number | null;
  assessmentId?: number | null;
  createdAt?: Date | string;
  certificationCourseId?: number;
  capacity?: number | null;
  reachedMeshIndex?: number | null;
  eduV3ExternalJuryResult?: string | null;
  versionId?: number | null;
};

function buildAssessmentResult({
  id = databaseBuffer.getNextId(),
  pixScore = 456,
  reproducibilityRate = null,
  level = null,
  status = AssessmentResult.status.VALIDATED,
  emitter = null,
  commentByAutoJury,
  commentByJury,
  commentForCandidate = 'Some comment for candidate',
  commentForOrganization = 'Some comment for organization',
  certificationCourseId,
  assessmentId = buildAssessment({ certificationCourseId }).id,
  juryId = buildUser().id,
  createdAt = new Date('2020-01-01'),
  capacity,
  reachedMeshIndex = null,
  eduV3ExternalJuryResult = null,
  versionId,
}: AssessmentResultAttributes = {}) {
  const values = {
    id,
    pixScore,
    reproducibilityRate,
    level,
    status,
    emitter,
    commentByAutoJury,
    commentByJury,
    commentForCandidate,
    commentForOrganization,
    juryId,
    assessmentId,
    createdAt,
    capacity,
    reachedMeshIndex,
    eduV3ExternalJuryResult,
    versionId,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'assessment-results',
    values,
  });
}

buildAssessmentResult.last = function (attributes: AssessmentResultAttributes & { certificationCourseId: number }) {
  const assessmentResult = buildAssessmentResult(attributes);

  buildCertificationCourseLastAssessmentResult({
    certificationCourseId: attributes.certificationCourseId,
    lastAssessmentResultId: assessmentResult.id,
  });

  return assessmentResult;
};

export { buildAssessmentResult };
