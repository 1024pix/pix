import type { LtiCampaignParticipation } from '../../../../lti/domain/models/LtiCampaignParticipation.js';

type LtiCampaignParticipationData = ConstructorParameters<typeof LtiCampaignParticipation>[0];
type LtiCampaignParticipationEventPayload = { ltiCampaignParticipation: LtiCampaignParticipationData };

export class LtiCampaignParticipationEvent {
  ltiCampaignParticipation: LtiCampaignParticipationData;

  constructor({ ltiCampaignParticipation }: LtiCampaignParticipationEventPayload) {
    this.ltiCampaignParticipation = ltiCampaignParticipation;
  }

  static get eventName() {
    return 'lti-campaign-participation.started';
  }

  get eventName() {
    return LtiCampaignParticipationEvent.eventName;
  }

  get payload(): LtiCampaignParticipationEventPayload {
    return { ltiCampaignParticipation: this.ltiCampaignParticipation };
  }
}
