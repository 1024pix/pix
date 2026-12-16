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

  const certificationResults = await knexConn('certification_results')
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
    .where('user_certification_results.userId', userId)
    .orderBy('user_certification_results.certificationCourseId');

  return certificationResults.map((certificationResult) => CertificateSummary.buildFrom(certificationResult));
}
