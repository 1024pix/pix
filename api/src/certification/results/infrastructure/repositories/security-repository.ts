import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';

export async function isCertificationCourseLinkedToUser({
  certificationCourseId,
  userId,
}: {
  certificationCourseId: number;
  userId: number;
}): Promise<boolean> {
  const knexConn = DomainTransaction.getConnection();
  const link = await knexConn('user_certification_results')
    .select('certificationResultId')
    .where({ certificationCourseId, userId })
    .first<{ certificationResultId: string } | undefined>();

  return Boolean(link);
}
