import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { Framework } from '../../../shared/domain/types.ts';
import { PENDING_CERTIFICATION_RESULT_STATUS } from '../../domain/constants.ts';
import { CertificateSummary } from '../../domain/models/CertificateSummary.js';
import type { CertificationResultStatus } from '../../domain/types.ts';

type CertificateSummaryRow = {
  certificationCourseId: number;
  algorithmEngineVersion: number;
  verificationCode: string;
  startedAt: Date;
  framework: Framework;
  certificationCenter: string;
  pixScore: number | null;
  commentForCandidate: string | null;
  commentByAutoJury: string | null;
  status: CertificationResultStatus | typeof PENDING_CERTIFICATION_RESULT_STATUS;
  reachedMeshIndex: number | null;
  v3EduExternalJuryResult: string | null;
  hasAcquiredClea: boolean | null;
  v2ComplementaryVoletPixAcquired: boolean | null;
  v2EduVoletExterneAcquired: boolean | null;
};

export async function findByUserId({ userId }: { userId: number }): Promise<CertificateSummary[]> {
  const knexConn = DomainTransaction.getConnection();

  const withResult = knexConn('certification_results')
    .select<CertificateSummaryRow[]>(
      'user_certification_results.certificationCourseId',
      'certification_results.algorithmEngineVersion',
      'certification_results.verificationCode',
      'certification_results.startedAt',
      'certification_results.framework',
      'certification_results.certificationCenter',
      'certification_results.pixScore',
      'certification_results.commentForCandidate',
      'certification_results.commentByAutoJury',
      'certification_results.status',
      'certification_results.reachedMeshIndex',
      'certification_results.v3EduExternalJuryResult',
      'certification_results.hasAcquiredClea',
      'certification_results.v2ComplementaryVoletPixAcquired',
      'certification_results.v2EduVoletExterneAcquired',
    )
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.userId', userId);

  const withoutResult = knexConn('certification-courses')
    .select(
      'certification-courses.id as certificationCourseId',
      'certification-courses.version as algorithmEngineVersion',
      'certification-courses.verificationCode',
      'certification-courses.createdAt as startedAt',
      'certification-courses.framework',
      'sessions.certificationCenter',
      knexConn.raw('NULL AS "pixScore"'),
      knexConn.raw('NULL AS "commentForCandidate"'),
      knexConn.raw('NULL AS "commentByAutoJury"'),
      knexConn.raw('? AS "status"', [PENDING_CERTIFICATION_RESULT_STATUS]),
      knexConn.raw('NULL AS "reachedMeshIndex"'),
      knexConn.raw('NULL AS "v3EduExternalJuryResult"'),
      knexConn.raw('NULL AS "hasAcquiredClea"'),
      knexConn.raw('NULL AS "v2ComplementaryVoletPixAcquired"'),
      knexConn.raw('NULL AS "v2EduVoletExterneAcquired"'),
    )
    .join('sessions', 'sessions.id', 'certification-courses.sessionId')
    .where('certification-courses.userId', userId)
    .whereNotExists(
      knexConn('user_certification_results')
        .select(1)
        .where('user_certification_results.certificationCourseId', knexConn.ref('certification-courses.id')),
    );

  const certificationResults = await withResult.unionAll(withoutResult).orderBy('certificationCourseId');

  return certificationResults.map((certificationResult) => CertificateSummary.buildFrom(certificationResult));
}
