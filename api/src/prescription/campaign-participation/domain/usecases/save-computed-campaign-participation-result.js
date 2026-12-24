import { CampaignSharedEvent } from '../../../../shared/domain/events/CampaignSharedEvent.ts';
import { CantCalculateCampaignParticipationResultError } from '../errors.js';

const saveComputedCampaignParticipationResult = async function ({
  participantResultsSharedRepository,
  campaignParticipationRepository,
  eventJobPublisherService,
  campaignParticipationId,
}) {
  const campaignParticipation = await campaignParticipationRepository.get(campaignParticipationId);
  if (!campaignParticipation.isShared) throw new CantCalculateCampaignParticipationResultError();

  const participantResultsShared = await participantResultsSharedRepository.get(campaignParticipationId);
  await participantResultsSharedRepository.save(participantResultsShared);

  // published once the results (mastery rate, pix score) are saved, so that subscribers can rely on them
  await eventJobPublisherService.publishEvent(
    new CampaignSharedEvent({
      campaignId: campaignParticipation.campaignId,
      campaignParticipationId,
      userId: campaignParticipation.userId,
      sharedAt: campaignParticipation.sharedAt,
    }),
  );
};

export { saveComputedCampaignParticipationResult };
