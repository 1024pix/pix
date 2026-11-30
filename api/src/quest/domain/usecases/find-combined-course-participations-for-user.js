import { config } from '../../../../config/config.js';
import { OrganizationLearnerParticipationStatuses } from '../models/combined-course-participations/entities/OrganizationLearnerParticipation.js';

export const findCombinedCourseParticipationsForUser = async ({
  userId,
  organizationLearnerParticipationRepository,
  combinedCourseIdsExploreIA = config.exploreIA.combinedCourseIds,
}) => {
  if (
    !combinedCourseIdsExploreIA ||
    !Array.isArray(combinedCourseIdsExploreIA) ||
    combinedCourseIdsExploreIA.length === 0
  ) {
    return [];
  }
  const idsExploreIA = combinedCourseIdsExploreIA.map(String);

  const participations = await organizationLearnerParticipationRepository.findByUserId({ userId });
  if (!participations.length) {
    return [];
  }

  const participationsExploreIA = participations.filter((participation) =>
    idsExploreIA.includes(participation.referenceId),
  );
  if (participationsExploreIA.length === 0) {
    return [];
  }

  const participatedCombinedCourseIds = new Set(
    participationsExploreIA.map((participation) => participation.referenceId),
  );

  for (const idExploreIA of idsExploreIA) {
    const hasParticipationForCurrentId = participatedCombinedCourseIds.has(idExploreIA);
    if (!hasParticipationForCurrentId) {
      return [{ hasExploreIAParticipation: true }];
    }
  }

  for (const participation of participationsExploreIA) {
    if (participation.status !== OrganizationLearnerParticipationStatuses.COMPLETED) {
      return [{ hasExploreIAParticipation: true }];
    }
  }

  return [];
};
