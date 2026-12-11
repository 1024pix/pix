import { withTransaction } from '../../../shared/domain/DomainTransaction.js';

export const startCombinedCourse = withTransaction(
  async ({
    userId,
    code,
    combinedCourseParticipantRepository,
    combinedCourseRepository,
    organizationLearnerParticipationRepository,
    userRepository,
    creditsApi,
  }) => {
    const combinedCourse = await combinedCourseRepository.getByCode({ code });
    const user = await userRepository.findById({ userId });

    const { id: organizationLearnerId } = await combinedCourseParticipantRepository.getOrCreateNewOrganizationLearner({
      userId,
      organizationId: combinedCourse.organizationId,
      organizationLearner: { firstName: user.firstName, lastName: user.lastName },
    });

    await creditsApi.consumeCredit({
      organizationLearnerId,
      organizationId: combinedCourse.organizationId,
    });

    await organizationLearnerParticipationRepository.saveCombinedCourseParticipation({
      organizationLearnerId,
      combinedCourseId: combinedCourse.id,
    });
  },
);
