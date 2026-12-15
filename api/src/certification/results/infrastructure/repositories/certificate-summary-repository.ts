import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { Framework } from '../../../shared/domain/types.ts';
import { PENDING_CERTIFICATION_RESULT_STATUS } from '../../domain/constants.ts';
import { CertificateSummary } from '../../domain/models/CertificateSummary.js';
import type { CertificationResultStatus } from '../../domain/types.ts';

type CertificateSummaryRow = {
  id: number;
  algorithmVersion: number;
  verificationCode: string;
  certificationStartedAt: Date;
  certificationFramework: Framework;
  certificationCenterName: string;
  pixScore: number | null;
  commentForCandidate: string | null;
  commentByAutoJury: string | null;
  status: CertificationResultStatus | typeof PENDING_CERTIFICATION_RESULT_STATUS;
  reachedMeshIndex: number | null;
  eduV3ExternalJuryResult: string | null;
  hasAcquiredClea: boolean | null;
  v2ComplementaryVoletPixAcquired: boolean | null;
  v2EduVoletExterneAcquired: boolean | null;
};

export async function findByUserId({ userId }: { userId: number }): Promise<CertificateSummary[]> {
  const knexConn = DomainTransaction.getConnection();

  const certificationResults = await knexConn('certification_results')
    .select<CertificateSummaryRow[]>({
      id: 'user_certification_results.certificationCourseId',
      algorithmVersion: 'certification_results.algorithmEngineVersion',
      verificationCode: 'certification_results.verificationCode',
      certificationStartedAt: 'certification_results.startedAt',
      certificationFramework: 'certification_results.framework',
      certificationCenterName: 'certification_results.certificationCenter',
      pixScore: 'certification_results.pixScore',
      commentForCandidate: 'certification_results.commentForCandidate',
      commentByAutoJury: 'certification_results.commentByAutoJury',
      status: 'certification_results.status',
      reachedMeshIndex: 'certification_results.reachedMeshIndex',
      eduV3ExternalJuryResult: 'certification_results.v3EduExternalJuryResult',
      hasAcquiredClea: 'certification_results.hasAcquiredClea',
      v2ComplementaryVoletPixAcquired: 'certification_results.v2ComplementaryVoletPixAcquired',
      v2EduVoletExterneAcquired: 'certification_results.v2EduVoletExterneAcquired',
    })
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.userId', userId)
    .orderBy('user_certification_results.certificationCourseId');

  return certificationResults.map(({ status, ...certificationResult }) =>
    CertificateSummary.buildFrom({
      ...certificationResult,
      assessmentResultStatus: status,
      isPublished: status !== PENDING_CERTIFICATION_RESULT_STATUS,
    }),
  );
}
