/**
 * @typedef {import ('../../usecases/index.js').CreditsLotRepository} CreditsLotRepository
 */

import { ActiveCredits } from '../models/ActiveCredits.js';

/**
 * Retrieves the credits of an organization, counted on its active lots only.
 * @param {Object} params
 * @param {number} params.organizationId
 * @param {CreditsLotRepository} params.creditsLotRepository
 * @returns {Promise<ActiveCredits>}
 */
const getOrganizationCreditsStatistics = async function ({ organizationId, creditsLotRepository }) {
  const creditsLots = await creditsLotRepository.findAllByOrganizationId({ organizationId });

  return new ActiveCredits(creditsLots);
};

export { getOrganizationCreditsStatistics };
