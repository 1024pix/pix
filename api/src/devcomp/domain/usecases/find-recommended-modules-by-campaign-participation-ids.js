import { RecommendedModule } from '../read-models/RecommendedModule.js';
import moduleService from '../services/module-service.js';

export const findRecommendedModulesByCampaignParticipationIds = async function ({
  campaignParticipationIds,
  moduleMetadataRepository,
  userRecommendedTrainingRepository,
  isForMultipleLearners = false,
  logger,
}) {
  const userRecommendedTrainings = await userRecommendedTrainingRepository.findModulesByCampaignParticipationIds({
    campaignParticipationIds,
    isForMultipleLearners,
  });

  const links = [...new Set(userRecommendedTrainings.map(({ link }) => link))];
  const moduleByLink = await moduleService.getModulesByLinks(links, moduleMetadataRepository);

  links
    .filter((link) => !moduleByLink.has(link))
    .forEach((link) => logger.error({ message: `Erreur sur le lien de la ressource : ${link}` }));

  return userRecommendedTrainings.flatMap(({ id, link, campaignParticipationId }) => {
    const module = moduleByLink.get(link);
    if (!module) return [];
    return [new RecommendedModule({ id, moduleId: module.id, shortId: module.shortId, campaignParticipationId })];
  });
};
