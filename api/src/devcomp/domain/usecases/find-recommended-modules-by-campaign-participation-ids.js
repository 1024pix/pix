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
  const links = userRecommendedTrainings.map(({ link }) => link);
  const modules = await moduleService.getModulesByLinks({ links, moduleMetadataRepository });
  const modulesMap = new Map(modules.map(({ link, module }) => [link, module]));

  const recommendedModules = [];
  userRecommendedTrainings.map(({ id, link, campaignParticipationId }) => {
    const module = modulesMap.get(link);

    if (module) {
      recommendedModules.push(
        new RecommendedModule({
          id,
          moduleId: module.id,
          shortId: module.shortId,
          campaignParticipationId,
        }),
      );
    } else {
      logger.error({ message: `Erreur sur le lien de la ressource : ${link}` });
    }
  });

  return recommendedModules;
};
