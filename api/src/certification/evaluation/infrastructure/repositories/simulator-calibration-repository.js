import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { createLRUCache } from '../../../../shared/infrastructure/caches/lru-cache.js';

/**
 * @typedef {{ challengeId: string, difficulty: number, discriminant: number }} Calibration
 */

/**
 * The calibrations of a version never change (a recalibration creates a new version): they are kept without expiry,
 * for the most recently used versions.
 * @type {ReturnType<typeof createLRUCache<number, ReadonlyArray<Calibration>>>}
 */
const CALIBRATIONS_BY_VERSION_ID_CACHE = createLRUCache({ max: 20 });

/**
 * Calibrated challenges of a version (difficulty and discriminant set), whatever their status or locale.
 * A version without calibration is not cached, in case its calibrations are being inserted.
 * @param {object} params
 * @param {number} params.versionId
 * @returns {Promise<ReadonlyArray<Calibration>>}
 */
export async function findByVersionId({ versionId }) {
  const cachedCalibrations = CALIBRATIONS_BY_VERSION_ID_CACHE.get(versionId);
  if (cachedCalibrations !== undefined) {
    return cachedCalibrations;
  }
  const knexConn = DomainTransaction.getConnection();
  const rows = await knexConn
    .select('challengeId', 'difficulty', 'discriminant')
    .from('certification-frameworks-challenges')
    .where({ versionId })
    .whereNotNull('difficulty')
    .whereNotNull('discriminant')
    .orderBy('challengeId');
  const calibrations = Object.freeze(rows.map((row) => Object.freeze({ ...row })));
  if (calibrations.length > 0) {
    CALIBRATIONS_BY_VERSION_ID_CACHE.set(versionId, calibrations);
  }
  return calibrations;
}

export function clearCache() {
  CALIBRATIONS_BY_VERSION_ID_CACHE.clear();
}
