import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../shared/domain/models/Frameworks.js';
import { CERTIFICATION_RESULT_STATUSES } from '../../domain/constants.ts';
import { CertificateSummary } from '../../domain/models/CertificateSummary.js';

/**
 * @param {number} userId
 * @returns {Promise<CertificateSummary[]>}
 */
export async function findByUserId({ userId }) {
  const knexConn = DomainTransaction.getConnection();

  const certificationCourses = await knexConn('certification-courses')
    .select('id', 'isPublished', 'version')
    .where({ userId })
    .orderBy('id', 'ASC');

  if (!(await featureToggles.get('readNewCertificationResults'))) {
    return findFromAssessmentResults(
      knexConn,
      certificationCourses.map(({ id }) => id),
    );
  }

  const summariesFromAssessmentResults = await findFromAssessmentResults(
    knexConn,
    certificationCourses.filter((certificationCourse) => !isPublishedV3(certificationCourse)).map(({ id }) => id),
  );
  const summariesFromCertificationResults = await findFromCertificationResults(
    knexConn,
    certificationCourses.filter(isPublishedV3).map(({ id }) => id),
  );

  return [...summariesFromAssessmentResults, ...summariesFromCertificationResults].toSorted((a, b) => a.id - b.id);
}

function isPublishedV3({ isPublished, version }) {
  return isPublished && AlgorithmEngineVersion.isV3(version);
}

async function findFromAssessmentResults(knexConn, certificationCourseIds) {
  if (certificationCourseIds.length === 0) {
    return [];
  }

  const certificationDatas = await knexConn('certification-courses')
    .select({
      id: 'certification-courses.id',
      algorithmVersion: 'certification-courses.version',
      verificationCode: 'certification-courses.verificationCode',
      certificationStartedAt: 'certification-courses.createdAt',
      isPublished: 'certification-courses.isPublished',
      certificationVersion: 'certification-courses.version',
      certificationFramework: 'certification-courses.framework',
      certificationCenterName: 'sessions.certificationCenter',
      pixScore: 'assessment-results.pixScore',
      commentForCandidate: 'assessment-results.commentForCandidate',
      commentByAutoJury: 'assessment-results.commentByAutoJury',
      assessmentResultStatus: 'assessment-results.status',
      reachedMeshIndex: 'assessment-results.reachedMeshIndex',
      eduV3ExternalJuryResult: 'assessment-results.eduV3ExternalJuryResult',
    })
    .join('sessions', 'sessions.id', 'certification-courses.sessionId')
    .join(
      'certification-courses-last-assessment-results',
      'certification-courses-last-assessment-results.certificationCourseId',
      'certification-courses.id',
    )
    .join(
      'assessment-results',
      'assessment-results.id',
      'certification-courses-last-assessment-results.lastAssessmentResultId',
    )
    .whereIn('certification-courses.id', certificationCourseIds)
    .orderBy('certification-courses.id', 'ASC');

  const certificateSummaries = [];

  for (const certificationData of certificationDatas) {
    const isDoubleCertification = AlgorithmEngineVersion.isV3(certificationData.certificationVersion)
      ? certificationData.certificationFramework === Frameworks.CLEA
      : certificationData.certificationFramework !== Frameworks.CORE;

    let isExtraCertificationAcquired = null;
    if (isDoubleCertification) {
      const extraCertificationResult = await _getExtraCertificationResult(certificationData.id, knexConn);
      isExtraCertificationAcquired = extraCertificationResult.isExtraCertificationAcquired;
    }

    certificateSummaries.push(
      CertificateSummary.buildFrom({
        ...certificationData,
        isExtraCertificationAcquired,
      }),
    );
  }

  return certificateSummaries;
}

async function findFromCertificationResults(knexConn, certificationCourseIds) {
  if (certificationCourseIds.length === 0) {
    return [];
  }

  const certificationResults = await knexConn('certification_results')
    .select({
      id: 'user_certification_results.certificationCourseId',
      algorithmVersion: 'certification_results.algorithmEngineVersion',
      verificationCode: 'certification_results.verificationCode',
      certificationStartedAt: 'certification_results.startedAt',
      certificationFramework: 'certification_results.framework',
      certificationCenterName: 'certification_results.certificationCenter',
      pixScore: 'certification_results.pixScore',
      commentForCandidate: 'certification_results.commentForCandidate',
      commentByAutoJury: 'certification_results.commentByAutoJury',
      assessmentResultStatus: 'certification_results.status',
      reachedMeshIndex: 'certification_results.reachedMeshIndex',
      eduV3ExternalJuryResult: 'certification_results.v3EduExternalJuryResult',
      hasAcquiredClea: 'certification_results.hasAcquiredClea',
    })
    .innerJoin(
      'user_certification_results',
      'user_certification_results.certificationResultId',
      'certification_results.id',
    )
    .whereIn('user_certification_results.certificationCourseId', certificationCourseIds)
    .whereIn('certification_results.status', Object.values(CERTIFICATION_RESULT_STATUSES));

  return certificationResults.map(({ hasAcquiredClea, ...certificationResult }) =>
    CertificateSummary.buildFrom({
      ...certificationResult,
      isPublished: true,
      isExtraCertificationAcquired:
        certificationResult.certificationFramework === Frameworks.CLEA ? hasAcquiredClea : null,
    }),
  );
}

function _getExtraCertificationResult(certificationId, knexConn) {
  return knexConn('complementary-certification-courses')
    .select({
      certificationCourseId: 'complementary-certification-courses.certificationCourseId',
      isExtraCertificationAcquired: knexConn.raw(`
          bool_and("complementary-certification-course-results"."acquired")
        `),
    })
    .join(
      'complementary-certification-course-results',
      'complementary-certification-courses.id',
      'complementary-certification-course-results.complementaryCertificationCourseId',
    )
    .where('complementary-certification-courses.certificationCourseId', certificationId)
    .groupBy('complementary-certification-courses.certificationCourseId')
    .orderBy('complementary-certification-courses.certificationCourseId', 'ASC')
    .first();
}
