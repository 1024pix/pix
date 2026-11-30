import { child, SCOPES } from '../../../shared/infrastructure/utils/logger.js';
import { UnauthorizedLtiOrganizationsError } from '../errors.js';
import { LtiDeepLinkingAccessToken } from '../models/LtiDeepLinkingAccessToken.js';

const logger = child('lti:controller', { event: SCOPES.LTI });

// TODO: À valider avec const logger = child('lti:controller', { event: SCOPES.LTI });Jonathan ? comment on lie à la création de la registration
// la registation à des networks/organizations ?

// TODO: À valider avec acquisition
// Ideally we would like api/src/organizational-entities/application/api/organization-api.js
// .findAllByOrganizationIdsAndNetworkId()

/**
 * @param {object} args
 * @param {Array<string>} args.organizationExternalIds
 * @param {import('../models/LtiPlatformRegistration.js').LtiPlatformRegistration} args.registration
 * @param {object} args.deepLinkingSettings
 * @param {string} args.audience
 * @param {import('../../../shared/infrastructure/repositories/organization-repository.js')} args.organizationRepository
 */
export async function authenticateDeepLinking({
  organizationExternalIds,
  registration,
  deepLinkingSettings,
  audience,
  organizationRepository,
}) {
  const organizationIds = await getGrantedOrganizationIds({
    organizationExternalIds,
    registration,
    organizationRepository,
  });

  const scope = 'lti-campaigns:read';
  const sessionId = crypto.randomUUID();
  const accessToken = new LtiDeepLinkingAccessToken({
    organizationIds,
    clientId: registration.clientId,
    deepLinkingSettings,
    scope,
    audience,
    sessionId,
  });
  return accessToken;
}

/**
 * @param {object} args
 * @param {Array<string>} args.organizationExternalIds
 * @param {import('../models/LtiPlatformRegistration.js').LtiPlatformRegistration} args.registration
 * @param {import('../../../shared/infrastructure/repositories/organization-repository.js')} args.organizationRepository
 */
async function getGrantedOrganizationIds({ organizationExternalIds, registration, organizationRepository }) {
  if (!organizationExternalIds || organizationExternalIds.length === 0) {
    return registration.authorizedOrganizationIds;
  }

  const organizationIds = [];
  for (const organizationExternalId of organizationExternalIds) {
    const organizations = await organizationRepository.findActiveScoOrganizationsByExternalId(organizationExternalId);
    organizationIds.push(
      ...organizations
        .filter((organization) => registration.hasAccessToOrganization(organization))
        .map((organization) => organization.id),
    );
  }

  if (organizationIds.length === 0) {
    logger.error(
      { organizationExternalIds, clientId: registration.clientId },
      'platform requested only unauthorized organizations',
    );
    throw new UnauthorizedLtiOrganizationsError();
  }

  return organizationIds;
}
