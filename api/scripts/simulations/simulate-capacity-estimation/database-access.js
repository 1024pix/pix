import * as versionApi from '../../../src/certification/configuration/application/api/version-api.js';
import * as calibratedChallengeRepository from '../../../src/certification/evaluation/infrastructure/repositories/calibrated-challenge-repository.js';

/**
 * Version of the referential with its `challengesConfiguration`, read in the database.
 * @param {number} versionId
 * @returns {Promise<object>}
 */
export async function loadVersion(versionId) {
  const version = await versionApi.getById({ id: versionId });
  if (!version) {
    throw new Error(`Version ${versionId} not found (does it have at least one tube in certification_versions_tubes?)`);
  }
  return version;
}

/**
 * Calibrated challenges of a version, read in the database, every one (the use case filters them itself).
 * @param {{ locale: string, version: object }} params
 * @returns {Promise<object[]>}
 */
export function findChallenges({ locale, version }) {
  return calibratedChallengeRepository.findActiveFlashCompatible({ locale, version });
}
