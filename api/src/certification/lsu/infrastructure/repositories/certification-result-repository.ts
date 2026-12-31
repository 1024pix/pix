import {
  CERTIFICATION_ASSESSMENT_STATES,
  MAXIMAL_CERTIFICATION_DURATION_IN_MS,
} from '../../../../certification/shared/domain/constants.js';
import { AlgorithmEngineVersion } from '../../../../certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../certification/shared/domain/models/Frameworks.js';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { status as CertificateStatus } from '../../domain/read-models/CertificateStatus.js';
import { CertificationResult, type CertificationResultProps } from '../../domain/read-models/CertificationResult.ts';

export async function findMostRecentByUserIds({ userIds }: { userIds: number[] }): Promise<CertificationResult[]> {
  const knexConn = DomainTransaction.getConnection();
  const durationExceededIfStartedBefore = new Date(Date.now() - MAXIMAL_CERTIFICATION_DURATION_IN_MS);

  const withResult = knexConn('certification_results')
    .select({
      userId: 'user_certification_results.userId',
      certificationCourseId: 'user_certification_results.certificationCourseId',
      firstName: 'certification_results.firstName',
      middleName: 'certification_results.middleName',
      thirdName: 'certification_results.thirdName',
      lastName: 'certification_results.lastName',
      birthdate: 'certification_results.birthdate',
      nationalStudentId: 'certification_results.nationalStudentId',
      status: 'certification_results.status',
      pixScore: 'certification_results.pixScore',
      verificationCode: 'certification_results.verificationCode',
      startedAt: 'certification_results.startedAt',
      deliveredAt: 'certification_results.deliveredAt',
      certificationCenter: 'certification_results.certificationCenter',
      competenceLevels: knexConn.raw(`
        COALESCE(
          json_agg(
            json_build_object('competenceId', "certification_competence_results"."competenceId", 'level', "certification_competence_results"."level")
            ORDER BY "certification_competence_results"."competenceId"
          ) FILTER (WHERE "certification_competence_results"."competenceId" IS NOT NULL),
          '[]'
        )`),
    })
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .leftJoin(
      'certification_competence_results',
      'certification_competence_results.certificationResultId',
      'certification_results.id',
    )
    .whereIn('user_certification_results.userId', userIds)
    .whereIn('certification_results.status', [CertificateStatus.VALIDATED, CertificateStatus.REJECTED])
    .where((builder) => {
      builder
        .where('certification_results.algorithmEngineVersion', '<', AlgorithmEngineVersion.V3)
        .orWhereIn('certification_results.framework', [Frameworks.CORE, Frameworks.CLEA]);
    })
    .groupBy('certification_results.id', 'user_certification_results.certificationResultId');

  const withoutResult = knexConn('certification-courses')
    .select({
      userId: 'certification-courses.userId',
      certificationCourseId: 'certification-courses.id',
      firstName: 'certification-courses.firstName',
      middleName: 'organization-learners.middleName',
      thirdName: 'organization-learners.thirdName',
      lastName: 'certification-courses.lastName',
      birthdate: 'certification-courses.birthdate',
      nationalStudentId: 'organization-learners.nationalStudentId',
      status: knexConn.raw('?', [CertificateStatus.PENDING]),
      pixScore: knexConn.raw('NULL'),
      verificationCode: 'certification-courses.verificationCode',
      startedAt: 'certification-courses.createdAt',
      deliveredAt: knexConn.raw('NULL'),
      certificationCenter: 'sessions.certificationCenter',
      competenceLevels: knexConn.raw(`'[]'::json`),
    })
    .join('sessions', 'sessions.id', 'certification-courses.sessionId')
    .leftJoin('certification-candidates', 'certification-candidates.id', 'certification-courses.candidateId')
    .leftJoin('organization-learners', (join) => {
      join
        .on('organization-learners.id', 'certification-candidates.organizationLearnerId')
        .andOnNull('organization-learners.deletedAt');
    })
    .join('assessments', 'assessments.certificationCourseId', 'certification-courses.id')
    .whereIn('certification-courses.userId', userIds)
    .whereNull('sessions.publishedAt')
    .where((builder) => {
      builder
        .whereNot('assessments.state', CERTIFICATION_ASSESSMENT_STATES.STARTED)
        .orWhere('certification-courses.createdAt', '<', durationExceededIfStartedBefore);
    })
    .where((builder) => {
      builder
        .where('certification-courses.version', '<', AlgorithmEngineVersion.V3)
        .orWhereIn('certification-courses.framework', [Frameworks.CORE, Frameworks.CLEA]);
    })
    .whereNotExists(
      knexConn('user_certification_results')
        .select(1)
        .where('user_certification_results.certificationCourseId', knexConn.ref('certification-courses.id')),
    );

  const mostRecentByUser = knexConn
    // Wrapped: knex compiles a union before the GROUP BY of the first query
    .from(knexConn.unionAll([withResult, withoutResult], true).as('certifications'))
    .distinctOn('userId')
    .orderBy('userId')
    .orderBy('startedAt', 'desc')
    .as('mostRecentByUser');

  const rows = (await knexConn
    .select('*')
    .from(mostRecentByUser)
    .orderBy('lastName')
    .orderBy('firstName')
    .orderBy('certificationCourseId')) as CertificationResultProps[];

  return rows.map((row) => new CertificationResult(row));
}
