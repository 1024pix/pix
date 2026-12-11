import { usecases } from '../../domain/usecases/index.js';
import { OrganizationDTO } from './OrganizationDTO.js';
/**
 * @module OrganizationApi
 */

/**
 * @typedef {typeof import('./organization-api.js')} OrganizationApi
 */

/**
 * @typedef NotFoundError
 * @type {object}
 * @property {string} message
 * @property {string} code
 */

/**
 * @function
 * @name getOrganization
 *
 * @param {number} id
 * @returns {Promise<OrganizationDTO>}
 * @throws {NotFoundError} if organization does not exist
 */
export const getOrganization = async (id) => {
  return new OrganizationDTO(await usecases.getOrganizationById({ id }));
};

/**
 * @function
 * @name findOrganizationsByExternalIds
 *
 * @param {string[]} externalIds
 * @returns {Promise<OrganizationDTO[]>}
 */
export const findOrganizationsByExternalIds = async (externalIds) => {
  const organizations = await usecases.findActiveOrganizationsByExternalIds({ externalIds });
  return organizations.map((organization) => new OrganizationDTO(organization));
};
