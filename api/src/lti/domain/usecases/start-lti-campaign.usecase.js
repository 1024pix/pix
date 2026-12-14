import { child, SCOPES } from '../../../shared/infrastructure/utils/logger.js';
import { LTI_SCOPES } from '../constants.js';
import {
  InvalidLtiPlatformRegistrationError,
  LtiCampaignNotFoundError,
  LtiLineItemsInitializationError,
} from '../errors.js';

const logger = child('lti:register-lti-platform', { event: SCOPES.LTI });

const LINE_ITEMS_LOCALE = 'fr';

/**
 * Starts a campaign launched from an LTI platform: retrieves the campaign, initializes its line items
 * on the platform, then stores the data required to send the scores back to the platform later (idempotent).
 *
 * @param {object} args
 * @param {import('../models/LtiCampaignParticipation.js').LtiCampaignParticipation} args.ltiCampaignParticipation
 * @param {typeof import('../../infrastructure/repositories/lti-platform-registration.repository.js').ltiPlatformRegistrationRepository} args.ltiPlatformRegistrationRepository
 * @param {typeof import('../../infrastructure/repositories/lti-campaign.repository.js').ltiCampaignRepository} args.ltiCampaignRepository
 * @param {typeof import('../../infrastructure/repositories/lti-campaign-participation.repository.js').ltiCampaignParticipationRepository} args.ltiCampaignParticipationRepository
 * @param {typeof import('../services/lti.service.js').ltiService} args.ltiService
 * @param {typeof import('../services/lti.scoring.service.js').ltiScoringService} args.ltiScoringService
 * @param {(locale: string) => { __: (key: string) => string }} args.getI18n
 * @param {import('../../../shared/infrastructure/http-agent.js').httpAgent} args.httpAgent
 * @throws {InvalidLtiPlatformRegistrationError}
 * @throws {LtiCampaignNotFoundError}
 * @throws {LtiLineItemsInitializationError}
 */
export async function startLtiCampaign({
  ltiCampaignParticipation,
  ltiPlatformRegistrationRepository,
  ltiCampaignParticipationRepository,
  ltiCampaignRepository,
  ltiService,
  ltiScoringService,
  getI18n,
  httpAgent,
}) {
  const registration = await ltiPlatformRegistrationRepository.findByClientId(ltiCampaignParticipation.clientId);
  if (!registration || !registration.isActive) {
    logger.error({ clientId: ltiCampaignParticipation.clientId }, 'unknwon or inactive platform registration');
    throw new InvalidLtiPlatformRegistrationError();
  }

  const campaign = await ltiCampaignRepository.getLtiCampaign({ campaignId: ltiCampaignParticipation.campaignId });
  if (!campaign) {
    logger.error({ campaignId: ltiCampaignParticipation.campaignId }, 'unknown campaign ID');
    throw new LtiCampaignNotFoundError();
  }

  await ltiCampaignParticipationRepository.save(ltiCampaignParticipation);

  await registration.fetchPlatformOpenIdConfig({ httpAgent });

  const accessToken = await ltiService.getAccessToken({ scope: LTI_SCOPES.AGS_LINEITEM, registration });
  if (!accessToken) {
    throw new LtiLineItemsInitializationError('Could not get access token to initialize line items');
  }

  await ltiScoringService.initializeLineItems({
    lineItemsUrl: ltiCampaignParticipation.assignmentAndGradeService.lineitems,
    resourceLinkId: ltiCampaignParticipation.resourceLink.id,
    tag: campaign.lineItemTag,
    lineItems: campaign.buildLineItems(ltiCampaignParticipation.resourceLink.id, getI18n(LINE_ITEMS_LOCALE)),
    accessToken,
  });

  return campaign;
}
