import { DomainTransaction } from '../../../shared/domain/DomainTransaction.js';
import { OidcProvider } from '../../domain/models/OidcProvider.js';

/**
 * @module OidcProviderRepository
 */

const OIDC_PROVIDERS_TABLE_NAME = 'oidc-providers';

/**
 * @param {Object} oidcProviderProperties
 * @param {string} oidcProviderProperties.accessTokenLifespan
 * @param {Object} oidcProviderProperties.additionalRequiredProperties
 * @param {string} oidcProviderProperties.application
 * @param {string} oidcProviderProperties.applicationTld
 * @param {Object} oidcProviderProperties.claimMapping
 * @param {string} oidcProviderProperties.claimsToStore
 * @param {string} oidcProviderProperties.clientId
 * @param {string} oidcProviderProperties.connectionMethodCode
 * @param {boolean} oidcProviderProperties.enabled
 * @param {boolean} oidcProviderProperties.enabledForPixAdmin
 * @param {string} oidcProviderProperties.encryptedClientSecret
 * @param {Object} oidcProviderProperties.extraAuthorizationUrlParameters
 * @param {string} oidcProviderProperties.identityProvider
 * @param {Object} oidcProviderProperties.openidClientExtraMetadata
 * @param {string} oidcProviderProperties.openidConfigurationUrl
 * @param {string} oidcProviderProperties.organizationName
 * @param {string} oidcProviderProperties.postLogoutRedirectUri
 * @param {string} oidcProviderProperties.redirectUri
 * @param {string} oidcProviderProperties.scope
 * @param {boolean} oidcProviderProperties.shouldCloseSession
 * @param {string} oidcProviderProperties.slug
 * @param {string} oidcProviderProperties.source
 * @param {boolean} oidcProviderProperties.isVisible
 * @param {Object} dependencies
 * @returns {Promise<any[]>}
 */
const save = async function (oidcProviderProperties) {
  const knexConn = DomainTransaction.getConnection();

  return await knexConn(OIDC_PROVIDERS_TABLE_NAME)
    .insert({ ...oidcProviderProperties, updatedAt: knexConn.fn.now() })
    .onConflict('identityProvider')
    .merge()
    .returning('*');
};

/**
 * @return {Promise<Array<OidcProvider>>}
 */
const findAllOidcProviders = async function () {
  const knexConn = DomainTransaction.getConnection();
  const result = await knexConn.select().from(OIDC_PROVIDERS_TABLE_NAME);
  return result.map(_toDomain);
};

export const oidcProviderRepository = { save, findAllOidcProviders };

const _toDomain = (oidcProvider) => {
  return new OidcProvider(oidcProvider);
};
