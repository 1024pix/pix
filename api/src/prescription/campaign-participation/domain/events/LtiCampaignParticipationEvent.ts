export type LtiCampaignParticipationEventPayload = {
  clientId: string;
  platformUserSub: string;
  campaignId: number;
  campaignParticipationId: number;
  resourceLink?: object;
  assignmentAndGradeService?: object;
};

export class LtiCampaignParticipationEvent {
  clientId: string;
  platformUserSub: string;
  campaignId: number;
  campaignParticipationId: number;
  resourceLink?: object;
  assignmentAndGradeService?: object;

  constructor({
    clientId,
    platformUserSub,
    campaignId,
    campaignParticipationId,
    resourceLink,
    assignmentAndGradeService,
  }: LtiCampaignParticipationEventPayload) {
    this.clientId = clientId;
    this.platformUserSub = platformUserSub;
    this.campaignId = campaignId;
    this.campaignParticipationId = campaignParticipationId;
    this.resourceLink = resourceLink;
    this.assignmentAndGradeService = assignmentAndGradeService;
  }

  static get eventName() {
    return 'lti-campaign-participation.started';
  }

  get eventName() {
    return LtiCampaignParticipationEvent.eventName;
  }

  get payload(): LtiCampaignParticipationEventPayload {
    return { ...this };
  }
}
