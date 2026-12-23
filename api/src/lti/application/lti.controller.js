import { parseCookie, stringifySetCookie } from 'cookie';
import {
  allowInsecureRequests,
  Configuration,
  implicitAuthentication,
  randomNonce,
  randomState,
  useIdTokenResponseType,
} from 'openid-client';

import { BadRequestError } from '../../shared/application/errors/http-errors.js';
import * as urlService from '../../shared/domain/services/url-service.js';
import { getPixAuthUrl } from '../../shared/domain/services/url-service.js';
import { httpAgent } from '../../shared/infrastructure/http-agent.js';
import { getI18nFromRequest } from '../../shared/infrastructure/i18n/i18n.js';
import { child, SCOPES } from '../../shared/infrastructure/utils/logger.js';
import { getForwardedOrigin, RequestedApplication } from '../../shared/infrastructure/utils/network.js';
import { LTI_CLAIMS } from '../domain/constants.js';
import { LtiCampaignParticipation } from '../domain/models/LtiCampaignParticipation.js';
import { LtiDeepLinkingAccessToken } from '../domain/models/LtiDeepLinkingAccessToken.js';
import { ltiService } from '../domain/services/lti.service.js';
import { usecases } from '../domain/usecases/index.js';
import { ltiPlatformRegistrationRepository } from '../infrastructure/repositories/lti-platform-registration.repository.js';
import { ltiDeepLinkingSerializer } from '../infrastructure/serializers/html/lti-deep-linking-serializer.js';
import { ltiErrorSerializer } from '../infrastructure/serializers/html/lti-error-serializer.js';
import { ltiInitializationSerializer } from '../infrastructure/serializers/html/lti-initialization-serializer.js';
import { ltiRegistrationSerializer } from '../infrastructure/serializers/html/lti-registration-serializer.js';
import { ltiCampaignSerializer } from '../infrastructure/serializers/jsonapi/lti-campaign-serializer.js';

const logger = child('lti:controller', { event: SCOPES.LTI });

async function listPublicKeys(request, h, dependencies = { listLtiPublicKeys: usecases.listLtiPublicKeys }) {
  const publicKeys = await dependencies.listLtiPublicKeys();

  return h.response({ keys: publicKeys });
}

async function register(request, h, dependencies = { registerLtiPlatform: usecases.registerLtiPlatform, ltiService }) {
  const { openid_configuration: platformConfigurationUrl, registration_token: registrationToken } = request.query;

  try {
    await dependencies.registerLtiPlatform({ platformConfigurationUrl, registrationToken });

    return h
      .response(ltiRegistrationSerializer.serialize())
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective());
  } catch (err) {
    logger.warn({ err }, 'registration error');
    return h
      .response(ltiErrorSerializer.serialize({ title: 'Registration error', message: err.message ?? err }))
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective())
      .code(400);
  }
}

async function init(request, h, dependencies = { ltiPlatformRegistrationRepository, ltiService, httpAgent }) {
  logger.info({ payload: request.payload }, 'Init');

  const {
    client_id: clientId,
    login_hint: loginHint,
    lti_message_hint: ltiMessageHint,
    target_link_uri: targetLinkUri,
  } = request.payload;

  try {
    const registration = await dependencies.ltiPlatformRegistrationRepository.findByClientId(clientId);

    if (!registration) {
      logger.warn({ clientId }, 'unknown client id');
      throw new BadRequestError();
    }

    if (!registration.isActive) {
      logger.warn({ clientId }, 'registration is not active');
      throw new BadRequestError();
    }

    // FIXME check issuer?

    await registration.fetchPlatformOpenIdConfig({ httpAgent: dependencies.httpAgent });

    const state = randomState();
    const stateWithClientId = `${clientId}.${state}`;

    const nonce = randomNonce();
    const hashedNonce = new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(nonce))).toHex();

    return h
      .response(
        ltiInitializationSerializer.serialize({
          targetLinkUri,
          clientId,
          loginHint,
          ltiMessageHint,
          authorizationEndpoint: registration.authorizationEndpoint,
          nonce: hashedNonce,
          state: stateWithClientId,
        }),
      )
      .header('Content-Type', 'text/html; charset=utf-8')
      .header(
        'Set-Cookie',
        buildLtiInitCookie({
          name: `${clientId}_state`,
          value: state,
        }),
      )
      .header(
        'Set-Cookie',
        buildLtiInitCookie({
          name: `${clientId}_nonce`,
          value: nonce,
        }),
        { append: true },
      )
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective());
  } catch (err) {
    return h
      .response(
        ltiErrorSerializer.serialize({ title: 'Initialization error', message: 'Please contact your administrator' }),
      )
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective())
      .code(err.status ?? 500);
  }
}

async function deepLink(request, h, dependencies = { ltiService }) {
  const origin = getForwardedOrigin(request.headers);
  const requestedApplication = RequestedApplication.fromOrigin(origin);

  try {
    if (!requestedApplication.isPixOrga) {
      logger.warn('requested application should be PixOrga');
      throw new BadRequestError();
    }

    const { verifiedToken, registration } = await preLaunch(request);

    const messageType = verifiedToken[LTI_CLAIMS.CORE_MESSAGE_TYPE];

    if (messageType !== 'LtiDeepLinkingRequest') {
      logger.warn({ messageType }, 'wrong LTI message type');
      throw new BadRequestError();
    }

    const deepLinkingSettings = verifiedToken[LTI_CLAIMS.DL_DEEP_LINKING_SETTINGS];

    const customClaims = verifiedToken[LTI_CLAIMS.CORE_CUSTOM];
    const { organizationExternalIds } = dependencies.ltiService.deserializeDeepLinkingCustomClaims(customClaims);

    const ltiDeepLinkingAccessToken = await usecases.authenticateDeepLinking({
      organizationExternalIds,
      registration,
      deepLinkingSettings,
      audience: origin,
    });

    const locale = 'fr-FR'; // TODO: Generate this dynamically
    const campaignSelectionPageUrl = urlService.getPixOrgaUrl(locale, { pathname: '/embedded/lti-campaign-selection' });
    return h
      .redirect(campaignSelectionPageUrl)
      .header('Set-Cookie', ltiDeepLinkingAccessToken.encodedForSetCookieHeader)
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective());
  } catch (err) {
    return h
      .response(
        ltiErrorSerializer.serialize({ title: 'Deep linking error', message: 'Please contact your administrator' }),
      )
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective())
      .code(err.status ?? 500);
  }
}

async function findAvailableCampaigns(request, h) {
  const { organizationIds } = request.auth.credentials;
  logger.info({ organizationIds }, 'available campaigns');

  const ltiCampaigns = await usecases.getLtiCampaignsByOrganizations({ organizationIds });

  return h.response(ltiCampaignSerializer.serialize(ltiCampaigns));
}

async function selectCampaign(request, h, dependencies = { ltiService }) {
  const {
    credentials: { organizationIds },
    artifacts: { registration, deepLinkingSettings },
  } = request.auth;

  const i18n = getI18nFromRequest(request);
  const { campaignId } = request.payload;

  try {
    const campaign = await usecases.getLtiCampaign({ campaignId });

    if (!campaign?.belongsToOneOf(organizationIds)) {
      logger.warn({ campaignId, organizationIds }, 'campaign does not belong to organizations');
      throw new BadRequestError();
    }

    const deepLinkingResponse = await dependencies.ltiService.encodeDeepLinkingResponse({
      contentItems: [campaign.buildContentItem(i18n)],
      registration,
      deepLinkingSettings,
    });

    // FIXME revoke access token's session

    return h
      .response(
        ltiDeepLinkingSerializer.serialize({
          deepLinkingResponse,
          deepLinkingReturnUrl: deepLinkingSettings.deep_link_return_url,
        }),
      )
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Set-Cookie', LtiDeepLinkingAccessToken.setCookieHeaderForClearing())
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective());
  } catch (err) {
    return h
      .response(
        ltiErrorSerializer.serialize({ title: 'Deep linking error', message: 'Please contact your administrator' }),
      )
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Content-Security-Policy', await dependencies.ltiService.getFrameAncestorsDirective())
      .code(err.status ?? 500);
  }
}

async function resourceLink(request, h, dependencies = { urlService, startLtiCampaign: usecases.startLtiCampaign }) {
  const { verifiedToken, registration } = await preLaunch(request);
  const messageType = verifiedToken[LTI_CLAIMS.CORE_MESSAGE_TYPE];

  if (messageType !== 'LtiResourceLinkRequest') {
    throw new BadRequestError(`Wrong messageType, should be "LtiResourceLinkRequest" but was "${messageType}"`);
  }

  const { campaign_id: campaignId, campaign_code: campaignCode } = verifiedToken[LTI_CLAIMS.CORE_CUSTOM];

  const ltiCampaignParticipation = new LtiCampaignParticipation({
    clientId: registration.clientId,
    platformUserSub: verifiedToken.sub,
    campaignId,
    resourceLink: verifiedToken[LTI_CLAIMS.CORE_RESOURCELINK],
    assignmentAndGradeService: verifiedToken[LTI_CLAIMS.AGS_ENDPOINT],
  });

  const locale = 'fr-FR'; // TODO: Generate this dynamically

  const campaignUrl = dependencies.urlService.getPixAppUrl(locale, { pathname: `/campagnes/${campaignCode}` });
  return h.redirect(campaignUrl).header('Set-Cookie', ltiCampaignParticipation.encodedForSetCookieHeader);
}

export const ltiController = {
  listPublicKeys,
  register,
  init,
  deepLink,
  findAvailableCampaigns,
  selectCampaign,
  resourceLink,
};

async function preLaunch(request, dependencies = { ltiPlatformRegistrationRepository, httpAgent }) {
  const [clientId, state] = request.payload.state.split('.');

  const registration = await dependencies.ltiPlatformRegistrationRepository.findByClientId(clientId);

  if (!registration) {
    logger.warn({ clientId }, 'unknown client id');
    throw new BadRequestError();
  }

  if (!registration.isActive) {
    logger.warn({ clientId }, 'registration is not active');
    throw new BadRequestError();
  }

  await registration.fetchPlatformOpenIdConfig({ httpAgent: dependencies.httpAgent });

  const implicitFlowUrl = new URL(request.url);
  implicitFlowUrl.hash = new URLSearchParams({
    state,
    id_token: request.payload.id_token,
  });

  const { [`${clientId}_state`]: expectedState, [`${clientId}_nonce`]: expectedNonce } = parseCookie(
    request.headers.cookie,
  );
  const hashedExpectedNonce = new Uint8Array(
    await crypto.subtle.digest('SHA-512', new TextEncoder().encode(expectedNonce)),
  ).toHex();

  const openidclientConfig = new Configuration(registration.platformOpenIdConfig, clientId, registration.toolConfig);
  useIdTokenResponseType(openidclientConfig);
  allowInsecureRequests(openidclientConfig);

  const verifiedToken = await implicitAuthentication(openidclientConfig, implicitFlowUrl, hashedExpectedNonce, {
    expectedState,
  });

  return { verifiedToken, registration };
}

function buildLtiInitCookie({ name, value }) {
  return stringifySetCookie({
    name,
    value,
    secure: true,
    httpOnly: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 60,
    domain: getDomain('fr-FR'),
  });
}
// rajouter dans api/scalingo.json un DOMAIN_PIX_AUTH sinon la valeur par défaut est https://auth.pix et le retour final est pix.fr au lieu de review.pix.fr
function getDomain(locale) {
  const pixAuthUrl = getPixAuthUrl(locale);
  const { hostname } = new URL(pixAuthUrl);
  return hostname.split('.').slice(1).join('.');
}
