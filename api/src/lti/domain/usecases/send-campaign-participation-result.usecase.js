import { child, SCOPES } from '../../../shared/infrastructure/utils/logger.js';
import { LTI_SCOPES } from '../constants.js';
import { InvalidLtiPlatformRegistrationError, LtiScoreSendingError } from '../errors.js';

const logger = child('lti:send-campaign-participation-result', { event: SCOPES.LTI });

/**
 * Sends the result of a shared campaign participation to the LTI platform the user launched the campaign from:
 * one score per line item of the campaign.
 *
 * @param {object} args
 * @param {number} args.campaignId
 * @param {number} args.campaignParticipationId
 * @param {number} args.userId
 * @param {Date} args.sharedAt date of the participation sharing, used as score timestamp
 * @param {typeof import('../../infrastructure/repositories/lti-campaign.repository.js').ltiCampaignRepository} args.ltiCampaignRepository
 * @param {typeof import('../../infrastructure/repositories/lti-campaign-participation.repository.js').ltiCampaignParticipationRepository} args.ltiCampaignParticipationRepository
 * @param {typeof import('../../infrastructure/repositories/lti-platform-registration.repository.js').ltiPlatformRegistrationRepository} args.ltiPlatformRegistrationRepository
 * @param {typeof import('../services/lti.service.js').ltiService} args.ltiService
 * @param {typeof import('../services/lti.scoring.service.js').ltiScoringService} args.ltiScoringService
 * @param {import('../../../shared/infrastructure/http-agent.js').httpAgent} args.httpAgent
 * @returns {Promise<void>}
 * @throws {LtiScoreSendingError}
 */
export async function sendCampaignParticipationResult({
  campaignId,
  campaignParticipationId,
  userId,
  sharedAt,
  ltiCampaignRepository,
  ltiCampaignParticipationRepository,
  ltiPlatformRegistrationRepository,
  ltiService,
  ltiScoringService,
  httpAgent,
}) {
  const ltiCampaignParticipation = await ltiCampaignParticipationRepository.getByCampaignParticipationId({
    campaignParticipationId,
  });

  // the event is published for every shared participation: only those launched through LTI have scores to send
  if (!ltiCampaignParticipation) {
    logger.debug({ campaignParticipationId }, 'participation not launched through LTI, no score to send');
    return;
  }

  const registration = await ltiPlatformRegistrationRepository.findByClientId(ltiCampaignParticipation.clientId);
  if (!registration || !registration.isActive) {
    logger.error({ clientId: ltiCampaignParticipation.clientId }, 'unknwon or inactive platform registration');
    throw new InvalidLtiPlatformRegistrationError();
  }

  const campaign = await ltiCampaignRepository.getLtiCampaign({ campaignId });
  const campaignParticipationResult = await ltiCampaignParticipationRepository.getCampaignParticipationResult({
    campaign,
    campaignParticipationId,
    userId,
  });

  await registration.fetchPlatformOpenIdConfig({ httpAgent });

  const accessToken = await ltiService.getAccessToken({
    scope: [LTI_SCOPES.AGS_LINEITEM, LTI_SCOPES.AGS_SCORE].join(' '),
    registration,
  });
  if (!accessToken) {
    throw new LtiScoreSendingError('Could not get access token to send scores');
  }

  await ltiScoringService.sendScores({
    lineItemsUrl: ltiCampaignParticipation.assignmentAndGradeService.lineitems,
    resourceLinkId: ltiCampaignParticipation.resourceLink.id,
    tag: campaign.lineItemTag,
    ltiUserId: ltiCampaignParticipation.platformUserSub,
    scores: campaign.buildLineItemScores(campaignParticipationResult),
    timestamp: sharedAt,
    accessToken,
  });
}
