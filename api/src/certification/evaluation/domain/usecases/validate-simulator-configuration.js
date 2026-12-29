/**
 * @typedef {import('./index.js').VersionApi} VersionApi
 */

import { NotFoundError } from '../../../../shared/domain/errors.js';
import { validateChallengesConfiguration } from '../services/simulation/validate-challenges-configuration.js';

/**
 * Validates an algorithm configuration applied over the configuration of a version.
 * @param {object} params
 * @param {number} params.versionId
 * @param {object} [params.challengesConfiguration] - settings applied over the version configuration
 * @param {VersionApi} params.versionApi
 */
export async function validateSimulatorConfiguration({ versionId, challengesConfiguration, versionApi }) {
  const version = await versionApi.getById({ id: versionId });
  if (!version) {
    throw new NotFoundError(`Version ${versionId} not found`);
  }
  return validateChallengesConfiguration({
    versionConfiguration: version.challengesConfiguration,
    challengesConfiguration,
  });
}
