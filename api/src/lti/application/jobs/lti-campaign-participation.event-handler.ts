import {
  LtiCampaignParticipationEvent,
  type LtiCampaignParticipationEventPayload,
} from '../../../prescription/campaign-participation/domain/events/LtiCampaignParticipationEvent.ts';
import { EventHandler } from '../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { JobConcurrency } from '../../../shared/infrastructure/jobs/default-config.js';
import { LtiCampaignParticipation } from '../../domain/models/LtiCampaignParticipation.js';
import { usecases } from '../../domain/usecases/index.js';

export class LtiCampaignParticipationEventHandler extends EventHandler {
  constructor() {
    super('lti-campaign-participation.event-queue', LtiCampaignParticipationEvent.eventName, {
      description:
        'Lors du démarrage d’une campagne via LTI, enregistre la participation dans le domaine LTI et créé les lineitems sur la plateforme.',
      team: JobTeam.ACCES,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  async handle({
    data,
    dependencies = { usecases },
  }: {
    data: LtiCampaignParticipationEventPayload;
    dependencies?: { usecases: typeof usecases };
  }) {
    const event = new LtiCampaignParticipationEvent(data);

    const ltiCampaignParticipation = new LtiCampaignParticipation(event);
    const { campaignId } = event;

    await dependencies.usecases.startLtiCampaign({ ltiCampaignParticipation, campaignId });
  }
}
