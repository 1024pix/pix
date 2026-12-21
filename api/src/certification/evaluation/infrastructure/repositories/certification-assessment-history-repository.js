import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';

/**
 * @param {Array<CertificationAssessmentHistory>} certificationAssessmentHistories
 */
export async function saveMany(certificationAssessmentHistories) {
  const capacities = certificationAssessmentHistories.flatMap(({ capacityHistory }) => capacityHistory);
  if (capacities.length === 0) return;

  const knexConn = DomainTransaction.getConnection();
  await knexConn('certification-challenge-capacities')
    .insert(capacities)
    .onConflict('certificationChallengeId')
    .merge();
}
