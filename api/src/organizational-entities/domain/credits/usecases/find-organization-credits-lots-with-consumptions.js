/**
 * @typedef {import ('../../usecases/index.js').CreditsLotRepository} CreditsLotRepository
 */

/**
 * Retrieves the credits lots of an organization with their consumptions,
 * @param {Object} params
 * @param {number} params.organizationId
 * @param {CreditsLotRepository} params.creditsLotRepository
 * @returns {Promise<Array<import('../models/OrganizationCreditsLotWithConsumptions.js').OrganizationCreditsLotWithConsumptions>>}
 */
const findOrganizationCreditsLotsWithConsumptions = async function ({ organizationId, creditsLotRepository }) {
  const creditsLots = await creditsLotRepository.findAllWithConsumptionsByOrganizationId({
    organizationId,
  });

  return creditsLots;
};

export { findOrganizationCreditsLotsWithConsumptions };
