import { LtiCampaignParticipationEventHandler } from './application/jobs/lti-campaign-participation.event-handler.ts';
import { SendCampaignParticipationResultEventHandler } from './application/jobs/send-campaign-participation-result.event-handler.js';

export const ltiJobControllers = [LtiCampaignParticipationEventHandler, SendCampaignParticipationResultEventHandler];
