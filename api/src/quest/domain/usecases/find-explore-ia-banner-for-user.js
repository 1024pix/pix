import { config } from '../../../../config/config.js';
import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../constants.js';
import { CombinedCourseExploreIaCarousel } from '../models/combined-course-participations/value-objects/CombinedCourseExploreIaCarousel.ts';

export const findExploreIaBannerForUser = async ({
  userId,
  organizationLearnerRepository,
  organizationLearnerParticipationRepository,
  combinedCourseRepository,
  combinedCourseIdsExploreIA = config.exploreIA.combinedCourseIds,
  exploreIAOrganizationId = config.exploreIA.organizationId,
}) => {
  if (
    !combinedCourseIdsExploreIA ||
    !Array.isArray(combinedCourseIdsExploreIA) ||
    combinedCourseIdsExploreIA.length === 0
  ) {
    return new CombinedCourseExploreIaCarousel({ shouldDisplayBanner: false });
  }

  const organizationLearners = await organizationLearnerRepository.findByUserId({ userId });
  const organizationLearnerForExploreIA = organizationLearners.find(
    (organizationLearner) => Number(organizationLearner.organizationId) === Number(exploreIAOrganizationId),
  );

  if (!organizationLearnerForExploreIA) {
    return new CombinedCourseExploreIaCarousel({ shouldDisplayBanner: false });
  }

  const idsExploreIA = combinedCourseIdsExploreIA.map(Number);
  const participationsExploreIA = await organizationLearnerParticipationRepository.findByLearnerIdsAndCombinedCourseIds(
    {
      organizationLearnerIds: [organizationLearnerForExploreIA.id],
      combinedCourseIds: idsExploreIA,
    },
  );
  if (participationsExploreIA.length === 0) {
    return new CombinedCourseExploreIaCarousel({ shouldDisplayBanner: false });
  }

  const participatedCombinedCourseIds = new Set(participationsExploreIA.map(({ referenceId }) => Number(referenceId)));

  for (const idExploreIA of idsExploreIA) {
    const hasParticipationForCurrentId = participatedCombinedCourseIds.has(idExploreIA);
    if (!hasParticipationForCurrentId) {
      const combinedCourses = await combinedCourseRepository.findByIds({ ids: idsExploreIA });

      return new CombinedCourseExploreIaCarousel({
        shouldDisplayBanner: true,
        combinedCourses,
        participations: participationsExploreIA,
        exploreIaCombinedCourseIds: idsExploreIA,
      });
    }
  }

  for (const participation of participationsExploreIA) {
    if (participation.status !== ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED) {
      const combinedCourses = await combinedCourseRepository.findByIds({ ids: idsExploreIA });

      return new CombinedCourseExploreIaCarousel({
        shouldDisplayBanner: true,
        combinedCourses,
        participations: participationsExploreIA,
        exploreIaCombinedCourseIds: idsExploreIA,
      });
    }
  }

  return new CombinedCourseExploreIaCarousel({
    shouldDisplayBanner: false,
  });
};
