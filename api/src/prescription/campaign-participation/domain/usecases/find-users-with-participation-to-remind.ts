import type { UserToRemind } from '../read-models/UserToRemind.ts';
import type { Dependencies } from './index.js';

const findUsersWithParticipationToRemind = async function ({
  participationReminderRepository,
}: Dependencies): Promise<UserToRemind[]> {
  const campaignParticipantsToRemind = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
    new Date(),
  );
  const combinedCourseParticipantsToRemind =
    await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(new Date());

  const usersToRemind = new Map(
    campaignParticipantsToRemind.concat(combinedCourseParticipantsToRemind).map((user) => [user.id, user]),
  );

  return [...usersToRemind.values()];
};

export { findUsersWithParticipationToRemind };
