import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';

type CalibratedChallenge = { challengeId: string; alpha: number; delta: number };

export async function saveMany({
  calibratedChallenges,
  calibrationVersionId,
}: {
  calibratedChallenges: CalibratedChallenge[];
  calibrationVersionId: number;
}) {
  const knexConn = DomainTransaction.getConnection();

  const rows = calibratedChallenges.map(({ challengeId, alpha, delta }) => ({
    calibrationVersionId,
    challengeId,
    discriminant: alpha,
    difficulty: delta,
  }));

  await knexConn.batchInsert('calibration_challenges', rows);
}
