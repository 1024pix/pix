/**
 * @typedef {Pick<import('./index.js').Dependencies, 'organizationRepository'> & {
 *   externalIds: Array<string>
 * }} FindActiveOrganizationsByExternalIdsParams
 */

/**
 * Finds the active (non-archived) organizations matching the given external ids.
 * The match on external id is case-insensitive.
 *
 * @param {FindActiveOrganizationsByExternalIdsParams} params
 * @returns {Promise<Array<import('../models/Organization.js').Organization>>} The matching active organizations (empty if none match)
 */
export const findActiveOrganizationsByExternalIds = async ({ externalIds, organizationRepository }) => {
  return await organizationRepository.findActiveOrganizationsByExternalIds(externalIds);
};
