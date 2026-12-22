import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import {
  CERTIFICATION_ASSESSMENT_STATES,
  MAXIMAL_CERTIFICATION_DURATION_IN_MS,
} from '../../../shared/domain/constants.js';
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
  const durationExceededIfStartedBefore = new Date(Date.now() - MAXIMAL_CERTIFICATION_DURATION_IN_MS);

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
    .select({
      certificationCourseId: 'certification-courses.id',
      algorithmEngineVersion: 'certification-courses.version',
      verificationCode: 'certification-courses.verificationCode',
      startedAt: 'certification-courses.createdAt',
      framework: 'certification-courses.framework',
      certificationCenter: 'sessions.certificationCenter',
      pixScore: knexConn.raw('NULL'),
      commentForCandidate: knexConn.raw('NULL'),
      commentByAutoJury: knexConn.raw('NULL'),
      status: knexConn.raw('?', [PENDING_CERTIFICATION_RESULT_STATUS]),
      reachedMeshIndex: knexConn.raw('NULL'),
      v3EduExternalJuryResult: knexConn.raw('NULL'),
      hasAcquiredClea: knexConn.raw('NULL'),
      v2ComplementaryVoletPixAcquired: knexConn.raw('NULL'),
      v2EduVoletExterneAcquired: knexConn.raw('NULL'),
    })
    .join('sessions', 'sessions.id', 'certification-courses.sessionId')
    .join('assessments', 'assessments.certificationCourseId', 'certification-courses.id')
    .where('certification-courses.userId', userId)
    .whereNull('sessions.publishedAt')
    .where((builder) => {
      builder
        .whereNot('assessments.state', CERTIFICATION_ASSESSMENT_STATES.STARTED)
        .orWhere('certification-courses.createdAt', '<', durationExceededIfStartedBefore);
    })
    .whereNotExists(
      knexConn('user_certification_results')
        .select(1)
        .where('user_certification_results.certificationCourseId', knexConn.ref('certification-courses.id')),
    );

  const certificationResults = await withResult.unionAll(withoutResult).orderBy('certificationCourseId');

  return certificationResults.map((certificationResult) => CertificateSummary.buildFrom(certificationResult));
}
