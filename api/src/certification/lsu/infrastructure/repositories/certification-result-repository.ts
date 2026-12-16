import { AlgorithmEngineVersion } from '../../../../certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../certification/shared/domain/models/Frameworks.js';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { AssessmentResult } from '../../../../shared/domain/models/AssessmentResult.js';
import { CertificationResult, type CertificationResultProps } from '../../domain/read-models/CertificationResult.ts';

export async function findMostRecentByUserIds({ userIds }: { userIds: number[] }): Promise<CertificationResult[]> {
  const knexConn = DomainTransaction.getConnection();

  const mostRecentByUser = knexConn('certification_results')
    .select({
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
    .whereNotIn('certification_results.status', [
      AssessmentResult.status.CANCELLED,
      AssessmentResult.status.CANCELLED_BY_JURY,
    ])
    .where((builder) => {
      builder
        .where('certification_results.algorithmEngineVersion', '<', AlgorithmEngineVersion.V3)
        .orWhereIn('certification_results.framework', [Frameworks.CORE, Frameworks.CLEA]);
    })
    .groupBy('certification_results.id', 'user_certification_results.certificationResultId')
    .distinctOn('user_certification_results.userId')
    .orderBy('user_certification_results.userId')
    .orderBy('certification_results.startedAt', 'desc')
    .as('mostRecentByUser');

  const rows = (await knexConn
    .select('*')
    .from(mostRecentByUser)
    .orderBy('lastName')
    .orderBy('firstName')
    .orderBy('certificationCourseId')) as CertificationResultProps[];

  return rows.map((row) => new CertificationResult(row));
}
