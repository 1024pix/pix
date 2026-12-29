/**
 * @typedef {import('./index.js').CalibratedChallengeRepository} CalibratedChallengeRepository
 * @typedef {import('./index.js').VersionApi} VersionApi
 */

import { NotFoundError } from '../../../../shared/domain/errors.js';

/**
 * Calibrated challenges a simulation of the version draws from, before the accessibility filter.
 * @param {object} params
 * @param {number} params.versionId
 * @param {string} params.locale
 * @param {VersionApi} params.versionApi
 * @param {CalibratedChallengeRepository} params.calibratedChallengeRepository
 * @returns {Promise<CalibratedChallenge[]>}
 */
export async function getSimulatorChallengeBank({ versionId, locale, versionApi, calibratedChallengeRepository }) {
  const version = await versionApi.getById({ id: versionId });
  if (!version) {
    throw new NotFoundError(`Version ${versionId} not found`);
  }
  return calibratedChallengeRepository.findActiveFlashCompatible({ locale, version });
}
