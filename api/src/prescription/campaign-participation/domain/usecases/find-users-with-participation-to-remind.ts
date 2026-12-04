import type { UserToRemind } from '../read-models/UserToRemind.ts';
import type { Dependencies } from './index.js';

// On va envoyer un mail transactionnel pour leur dire de finir leur parcours
//
// Email Brevo de relance (id 953)
//
// Champ dynamique
//     ? subject ?
//
//     description
//     title
//     hello
//     content
//     action
//     actionUrl
//
//
// X 1. Usecase réalisé "findUsers..." devient "sendReminderEmail..."
//
// X 2. bis : Regrouper les users par locale
//
// X 2. Mapper sur les users et pour chacun faire EmailFactory.buildEmail() avec ses données
//    - emailParameters : Voir dans EmailFactory
//    - emailParameters.variables : Champs dynamiques du template d'email (id: 953)
//
// X 3. Déclencher l'envoi de tous les emails via sendEmailAsync
//
// 4. Trads
//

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
