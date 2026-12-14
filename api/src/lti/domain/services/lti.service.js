import jsonwebtoken from 'jsonwebtoken';

import { cryptoService } from '../../../shared/domain/services/crypto-service.js';
import * as urlService from '../../../shared/domain/services/url-service.js';
import { httpAgent } from '../../../shared/infrastructure/http-agent.js';
import { child, SCOPES } from '../../../shared/infrastructure/utils/logger.js';
import { ltiPlatformRepository } from '../../infrastructure/repositories/lti-platform.repository.js';
import { LTI_CLAIMS, LTI_SCOPES, LTI_TOOL_CONFIGURATION } from '../constants.js';
import { InvalidLtiPlatformRegistrationError } from '../errors.js';
import { validatePlatformConfiguration } from '../validators/platform-configuration.validator.js';

const logger = child('lti:service', { event: SCOPES.LTI });

const ORGANIZATION_EXTERNAL_IDS_CUSTOM_CLAIM = 'pix_orgas';

export const ltiService = {
  /**
   * @param {string} platformConfigurationUrl
   * @returns {Promise<{
   *   ltiPlatform: import('../models/LtiPlatform.js').LtiPlatform
   *   platformConfiguration: import('oauth4webapi').AuthorizationServer
   * }>}
   */
  async discoverLtiPlatform(platformConfigurationUrl, dependencies = { httpAgent, ltiPlatformRepository }) {
    const { data: platformConfiguration, ...getConfigurationResponse } = await dependencies.httpAgent.get({
      url: platformConfigurationUrl,
      headers: { Accept: 'application/json' },
    });
    if (!getConfigurationResponse.isSuccessful) {
      logger.warn({ platformConfigurationUrl }, 'Could not fetch platform configuration');
      throw new InvalidLtiPlatformRegistrationError('Could not fetch platform configuration');
    }

    const validationError = validatePlatformConfiguration(platformConfiguration);
    if (validationError) {
      logger.warn({ platformConfiguration, err: validationError }, 'Invalid LTI platform configuration.');
      throw new InvalidLtiPlatformRegistrationError('Invalid LTI platform configuration', {
        cause: validationError,
      });
    }

    if (!platformConfigurationUrl.startsWith(platformConfiguration.issuer)) {
      logger.warn(
        { issuer: platformConfiguration.issuer, platformConfigurationUrl },
        'Inconsistent LTI platform configuration URL.',
      );
      throw new InvalidLtiPlatformRegistrationError('Inconsistent LTI platform configuration URL');
    }

    const ltiPlatform = await dependencies.ltiPlatformRepository.findByIssuer(platformConfiguration.issuer);
    if (!ltiPlatform) {
      logger.warn({ issuer: platformConfiguration.issuer }, 'Unauthorized LTI platform issuer.');
      throw new InvalidLtiPlatformRegistrationError('Unauthorized LTI platform issuer');
    }

    return { ltiPlatform, platformConfiguration };
  },

  createPixToolConfiguration({ locale = 'fr-FR' } = {}, dependencies = { urlService }) {
    const jwksUrl = dependencies.urlService.getPixAuthUrl(locale, { pathname: '/api/lti/keys' });
    const initiateLoginUrl = dependencies.urlService.getPixAuthUrl(locale, { pathname: '/api/lti/init' });
    const deepLinkingUrl = dependencies.urlService.getPixOrgaUrl(locale, { pathname: '/api/lti/deep-linking' });
    const resourceLinkUrl = dependencies.urlService.getPixAppUrl(locale, { pathname: '/api/lti/resource-link' });

    return {
      response_types: ['id_token'],
      jwks_uri: jwksUrl,
      initiate_login_uri: initiateLoginUrl,
      grant_types: ['client_credentials', 'implicit'],
      redirect_uris: [deepLinkingUrl, resourceLinkUrl],
      application_type: 'web',
      token_endpoint_auth_method: 'private_key_jwt',
      client_name: 'Pix',
      logo_uri: 'https://app.pix.fr/images/pix-logo.svg',
      scope: [
        LTI_SCOPES.AGS_SCORE,
        LTI_SCOPES.AGS_RESULT_READONLY,
        LTI_SCOPES.AGS_LINEITEM,
        LTI_SCOPES.NRPS_CONTEXTMEMBERSHIP_READONLY,
      ].join(' '),
      [LTI_TOOL_CONFIGURATION]: {
        target_link_uri: resourceLinkUrl,
        domain: new URL(resourceLinkUrl).hostname,
        description: 'Intégration avec la plateforme Pix',
        messages: [
          {
            type: 'LtiDeepLinkingRequest',
            target_link_uri: deepLinkingUrl,
          },
        ],
        claims: ['sub', 'iss', 'name', 'family_name', 'given_name', 'email'],
      },
    };
  },

  /**
   * @param {object} args
   * @param {import('../models/LtiPlatformRegistration.js').LtiPlatformRegistration} args.registration
   * @param {object} args.deepLinkingSettings
   * @param {object[]} args.contentItems
   */
  async encodeDeepLinkingResponse(
    { contentItems, registration, deepLinkingSettings },
    dependencies = { cryptoService },
  ) {
    const privateKey = {
      format: 'jwk',
      key: JSON.parse(await dependencies.cryptoService.decrypt(registration.encryptedPrivateKey)),
    };

    return jsonwebtoken.sign(
      {
        iss: registration.clientId,
        aud: deepLinkingSettings.deep_link_return_url,
        [LTI_CLAIMS.CORE_DEPLOYMENT_ID]: registration.deploymentId,
        [LTI_CLAIMS.CORE_MESSAGE_TYPE]: 'LtiDeepLinkingResponse',
        [LTI_CLAIMS.CORE_VERSION]: '1.3.0',
        [LTI_CLAIMS.DL_DATA]: deepLinkingSettings.data,
        [LTI_CLAIMS.DL_CONTENT_ITEMS]: contentItems,
      },
      privateKey,
      {
        expiresIn: 3600,
        algorithm: 'RS256',
        keyid: registration.publicKey.kid,
      },
    );
  },

  /**
   * Requests an access token to the platform of the registration (OAuth 2 client credentials grant),
   * for the given scope (AGS line items, scores...).
   *
   * @param {object} args
   * @param {string} args.scope
   * @param {import('../models/LtiPlatformRegistration.js').LtiPlatformRegistration} args.registration with its platform OpenID configuration fetched
   * @returns {Promise<{ token_type: string, access_token: string }|null>} null when the platform does not deliver an access token
   */
  async getAccessToken({ scope, registration }, dependencies = { cryptoService }) {
    const privateKey = {
      format: 'jwk',
      key: JSON.parse(await dependencies.cryptoService.decrypt(registration.encryptedPrivateKey)),
    };

    const client_assertion = jsonwebtoken.sign(
      {
        iss: registration.platformIssuer,
        sub: registration.clientId,
        aud: registration.platformOpenIdConfig.token_endpoint,
      },
      privateKey,
      {
        expiresIn: 3600,
        algorithm: 'RS256',
        keyid: registration.publicKey.kid,
      },
    );

    const res = await fetch(registration.platformOpenIdConfig.token_endpoint, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
        client_assertion,
        scope,
      }),
      headers: {
        'Content-type': 'application/x-www-form-urlencoded',
      },
    });

    if (!res.ok) {
      logger.error({ status: res.status, err: await res.text() }, 'could not get access token');
      return null;
    }

    return res.json();
  },

  deserializeDeepLinkingCustomClaims(customClaims) {
    return {
      organizationExternalIds:
        customClaims?.[ORGANIZATION_EXTERNAL_IDS_CUSTOM_CLAIM]
          ?.split(',')
          .map((organizationExternalId) => organizationExternalId.trim())
          .filter((organizationExternalId) => organizationExternalId !== '') ?? [],
    };
  },

  async getFrameAncestorsDirective(dependencies = { ltiPlatformRepository }) {
    const platforms = await dependencies.ltiPlatformRepository.findAll();

    if (platforms.length === 0) return "frame-ancestors 'none';";

    const platformIssuerOrigins = platforms.map(({ issuerOrigin }) => issuerOrigin);

    return `frame-ancestors ${platformIssuerOrigins.join(' ')};`;
  },
};
