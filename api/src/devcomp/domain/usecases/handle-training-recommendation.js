const handleTrainingRecommendation = async function ({
  locale,
  assessment,
  campaignRepository,
  knowledgeElementRepository,
  trainingRepository,
  userRecommendedTrainingRepository,
}) {
  if (!assessment.isCampaignParticipationAvailable()) {
    return;
  }
  const { campaignParticipationId } = assessment;
  const trainings = await trainingRepository.findWithTriggersByCampaignParticipationIdAndLocale({
    campaignParticipationId,
    locale,
  });

  if (trainings.length === 0) {
    return;
  }

  const campaignSkills = await campaignRepository.findSkillsByCampaignParticipationId({
    campaignParticipationId,
  });
  // A migrated user gets their knowledge on the versions of the skills the campaign targets.
  const knowledgeElements = await knowledgeElementRepository.findUniqByUserId({
    userId: assessment.userId,
    campaignSkillIds: campaignSkills.map(({ id }) => id),
  });

  for (const training of trainings) {
    if (training.shouldBeObtained(knowledgeElements, campaignSkills)) {
      await userRecommendedTrainingRepository.save({
        userId: assessment.userId,
        trainingId: training.id,
        campaignParticipationId,
      });
    }
  }
  return;
};

export { handleTrainingRecommendation };
