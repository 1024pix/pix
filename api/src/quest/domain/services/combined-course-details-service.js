import { CombinedCourseDetails } from '../models/combined-course-participations/aggregates/CombinedCourseDetails.js';
import { DataForQuest } from '../models/quests/aggregates/DataForQuest.js';

async function instantiateCombinedCourseDetails({
  combinedCourseId,
  combinedCourseRepository,
  campaignRepository,
  recommendedModuleRepository,
  moduleRepository,
}) {
  const combinedCourse = await combinedCourseRepository.getById({ id: combinedCourseId });

  const combinedCourseDetails = new CombinedCourseDetails(combinedCourse, combinedCourse.quest);
  await combinedCourseDetails.setEncryptedUrl();
  const campaignIds = combinedCourseDetails.campaignIds;
  const campaigns = [];
  const targetProfileIds = [];
  for (const campaignId of campaignIds) {
    const campaign = await campaignRepository.get({ id: campaignId });
    campaigns.push(campaign);
    targetProfileIds.push(campaign.targetProfileId);
  }

  const modules = await moduleRepository.getByIds({ moduleIds: combinedCourseDetails.moduleIds });

  combinedCourseDetails.setItems({ campaigns, modules });

  let recommendableModuleIds = [];
  if (targetProfileIds.length > 0) {
    recommendableModuleIds = await recommendedModuleRepository.findIdsByTargetProfileIds({
      targetProfileIds,
    });
  }

  combinedCourseDetails.setRecommandableModuleIds(recommendableModuleIds);

  return combinedCourseDetails;
}

async function getCombinedCourseDetails({
  combinedCourseDetails,
  organizationLearnerId,
  organizationLearnerParticipationRepository,
  eligibilityRepository,
  recommendedModuleRepository,
  reward,
}) {
  let recommendedModuleIdsForUser = [];
  let dataForQuest;
  let participation;

  if (organizationLearnerId) {
    participation = await organizationLearnerParticipationRepository.findByLearnerIdAndCombinedCourseIds({
      organizationLearnerId,
      combinedCourseIds: [combinedCourseDetails.id],
    });
  }

  if (participation) {
    const eligibility = await eligibilityRepository.findByOrganizationAndOrganizationLearnerId({
      organizationLearnerId,
      organizationId: combinedCourseDetails.organizationId,
      moduleIds: combinedCourseDetails.moduleIds,
    });

    dataForQuest = new DataForQuest({ eligibility });

    const campaignParticipationIds =
      combinedCourseDetails.quest.findCampaignParticipationIdsContributingToQuest(dataForQuest);

    if (campaignParticipationIds.length > 0) {
      recommendedModuleIdsForUser = await recommendedModuleRepository.findIdsByCampaignParticipationIds({
        campaignParticipationIds,
      });
    }
  }

  combinedCourseDetails.setDataAndGenerateItems({
    participation,
    recommendedModuleIdsForUser,
    dataForQuest,
    reward,
  });

  return combinedCourseDetails;
}

async function getCombinedCourseDetailsForMultipleLearners({
  combinedCourseDetails,
  organizationLearners,
  organizationLearnerParticipationRepository,
  eligibilityRepository,
  recommendedModuleRepository,
  profileRewardRepository,
  combinedCourseParticipantRepository,
}) {
  const organizationLearnerIds = organizationLearners.map((organizationLearner) => organizationLearner.id);
  const userIds = organizationLearners.map((organizationLearner) => organizationLearner.userId);

  const participations = await organizationLearnerParticipationRepository.findByLearnerIdsAndCombinedCourseIds({
    organizationLearnerIds,
    combinedCourseIds: [combinedCourseDetails.id],
  });

  const organizationLearnersData = await combinedCourseParticipantRepository.findOrganizationLearnersByIds({
    organizationLearnerIds,
  });

  const participationByLearnerId = new Map(
    participations.map((participation) => [participation.organizationLearnerId, participation]),
  );

  const organizationLearnerByLearnerId = new Map(
    organizationLearnersData.map((organizationLearnerData) => [organizationLearnerData.id, organizationLearnerData]),
  );
  const learnerIdsWithParticipation = organizationLearnerIds.filter((organizationLearnerId) =>
    participationByLearnerId.has(organizationLearnerId),
  );

  const resultsByLearnerId = new Map();

  const eligibilities = await eligibilityRepository.findByOrganizationAndOrganizationLearnerIds({
    organizationLearnerIds: learnerIdsWithParticipation,
    organizationId: combinedCourseDetails.organizationId,
    moduleIds: combinedCourseDetails.moduleIds,
  });

  const profileRewards = await profileRewardRepository.findByUserIdsAndRewardId({
    rewardId: combinedCourseDetails.quest.rewardId,
    userIds,
  });
  const profileRewardByUserId = new Map(profileRewards.map((profileReward) => [profileReward.userId, profileReward]));

  const dataForQuestByLearnerIds = new Map();

  const campaignParticipationIdsByLearnerId = new Map();
  const campaignParticipationIds = [];

  for (const [organizationLearnerId, eligibility] of eligibilities) {
    const dataForQuest = new DataForQuest({ eligibility });
    dataForQuestByLearnerIds.set(organizationLearnerId, dataForQuest);
    const ids = combinedCourseDetails.quest.findCampaignParticipationIdsContributingToQuest(dataForQuest);
    campaignParticipationIdsByLearnerId.set(organizationLearnerId, ids);
    campaignParticipationIds.push(...ids);
  }

  let recommendedModulesByParticipation;

  if (campaignParticipationIds.length) {
    recommendedModulesByParticipation = await recommendedModuleRepository.findIdsByCampaignParticipationIds({
      campaignParticipationIds,
      isForMultipleLearners: true,
    });
  }

  const modulesByCampaignParticipationId = Map.groupBy(
    recommendedModulesByParticipation ?? [],
    (module) => module.campaignParticipationId,
  );

  for (const organizationLearner of organizationLearners) {
    const participation = participationByLearnerId.get(organizationLearner.id);
    const organizationLearnerData = organizationLearnerByLearnerId.get(organizationLearner.id);
    const dataForQuestByLearnerId = dataForQuestByLearnerIds.get(organizationLearner.id);
    const profileReward = profileRewardByUserId.get(organizationLearner.userId);

    const recommendedModuleIdsForUser = (campaignParticipationIdsByLearnerId.get(organizationLearner.id) ?? []).flatMap(
      (campaignParticipationId) => modulesByCampaignParticipationId.get(campaignParticipationId) ?? [],
    );

    combinedCourseDetails.setDataAndGenerateItems({
      participation,
      organizationLearner: organizationLearnerData,
      recommendedModuleIdsForUser,
      dataForQuest: dataForQuestByLearnerId,
      reward: { obtainedAt: profileReward?.createdAt },
    });

    const state = {
      id: combinedCourseDetails.id,
      status: combinedCourseDetails.status,
      participation,
      organizationLearnerData,
      items: combinedCourseDetails.items,
    };

    if (combinedCourseDetails.hasParticipation) {
      state.participationDetails = combinedCourseDetails.participationDetails;
    }

    resultsByLearnerId.set(organizationLearner.id, state);
  }

  return resultsByLearnerId;
}

export default {
  instantiateCombinedCourseDetails,
  getCombinedCourseDetails,
  getCombinedCourseDetailsForMultipleLearners,
};
