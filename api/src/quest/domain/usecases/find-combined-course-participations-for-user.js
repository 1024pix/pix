import { config } from '../../../../config/config.js';

export const findCombinedCourseParticipationsForUser = async ({
  userId,
  organizationLearnerRepository,
  organizationLearnerParticipationRepository,
  combinedCourseRepository,
  combinedCourseBlueprintRepository,
  combinedCourseIdsExploreIA = config.exploreIA.combinedCourseIds,
  exploreIAOrganizationId = config.exploreIA.organizationId,
}) => {
  if (
    !combinedCourseIdsExploreIA ||
    typeof combinedCourseIdsExploreIA !== 'string' ||
    combinedCourseIdsExploreIA.length === 0
  ) {
    return [];
  }
  const idsExploreIA = combinedCourseIdsExploreIA.split(',');

  const organizationLearners = await organizationLearnerRepository.findByUserId(userId);

  const organizationLearnerForExploreIA = organizationLearners.find(
    (organizationLearner) => organizationLearner.organizationId === exploreIAOrganizationId,
  );

  if (organizationLearnerForExploreIA.length === 0) {
    return new CombinedCourseExploreIACarousel({ isExploreIaInProgress: false });
  }

  const participations = await organizationLearnerParticipationRepository.findByLearnerIdAndCombinedCourseIds({
    organizationLearnerId: organizationLearnerForExploreIA.id,
    combinedCourseIds: idsExploreIA,
  });

  if (participations.length === 0) {
    return new CombinedCourseExploreIACarousel({ isExploreIaInProgress: false });
  }

  const combinedCourses = await combinedCourseRepository.findByIds({ ids: idsExploreIA });

  const combinedCourseBlueprints = await combinedCourseBlueprintRepository.findDurationSpanByCombinedCourseIds({
    combinedCourseIds: idsExploreIA,
  });

  if (combinedCourses.length === 0) {
    return new CombinedCourseExploreIACarousel({ isExploreIaInProgress: false });
  }

  return new CombinedCourseExploreIACarousel({
    isExploreIaInProgress: true,
    combinedCourses,
    combinedCourseBlueprints,
    participations,
  });
};
