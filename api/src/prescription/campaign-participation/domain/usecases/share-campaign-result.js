import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { UserNotAuthorizedToAccessEntityError } from '../../../../shared/domain/errors.js';
import { ParticipationResultCalculationJob } from '../models/ParticipationResultCalculationJob.js';

const shareCampaignResult = async function ({
  userId,
  campaignParticipationId,
  campaignParticipationRepository,
  participationResultCalculationJobRepository,
}) {
  const campaignParticipation = await campaignParticipationRepository.getLocked(campaignParticipationId);

  _checkUserIsOwnerOfCampaignParticipation(campaignParticipation, userId);

  campaignParticipation.share();
  await campaignParticipationRepository.updateWithSnapshot(campaignParticipation);

  await DomainTransaction.addSuccessHandler(async () => {
    await participationResultCalculationJobRepository.performAsync(
      new ParticipationResultCalculationJob({ campaignParticipationId }),
    );
  });
};

export { shareCampaignResult };

function _checkUserIsOwnerOfCampaignParticipation(campaignParticipation, userId) {
  if (campaignParticipation.userId !== userId) {
    throw new UserNotAuthorizedToAccessEntityError('User does not have an access to this campaign participation');
  }
}
