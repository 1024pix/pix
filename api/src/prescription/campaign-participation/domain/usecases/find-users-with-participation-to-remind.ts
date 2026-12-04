import { getPixAppUrl } from '../../../../shared/domain/services/url-service.js';
import { EmailFactory } from '../../../../shared/mail/domain/models/EmailFactory.js';
import { mailer } from '../../../../shared/mail/infrastructure/services/mailer.js';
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
  emailRepository,
}: Dependencies): Promise<void> {
  const campaignParticipantsToRemind = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
    new Date(),
  );
  const combinedCourseParticipantsToRemind =
    await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(new Date());

  const usersToRemind = new Map(
    campaignParticipantsToRemind.concat(combinedCourseParticipantsToRemind).map((user) => [user.id, user]),
  );

  const usersPerLocale = Map.groupBy(usersToRemind.values(), ({ locale }) => locale);

  for (const [locale, users] of usersPerLocale.entries()) {
    const factory = new EmailFactory({ app: 'pix-app', locale });
    for (const user of users) {
      const email = factory.buildEmail({
        template: mailer.participationReminderTemplateId as string,
        from: 'ne-pas-repondre+relance@pix.fr',
        to: user.email,
        subject: 'Vous avez un parcours à terminer !',
        variables: {
          description: '',
          title: 'Vous avez un parcours à terminer !',
          hello: `Bonjour ${user.firstName}`,
          content:
            'Bravo ! Vous avez commencé récemment un parcours sur la plateforme Pix.\n' +
            '\n' +
            "Vous pouvez reprendre le parcours là où vous l'aviez arrêté et continuer à développer vos compétences numériques !\n" +
            '\n' +
            'Cliquez ci-dessous pour accéder à vos parcours en cours :',
          action: 'Reprendre mon parcours',
          actionUrl: getPixAppUrl(user.locale, { pathname: '/mes-parcours' }),
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
      await emailRepository.sendEmailAsync(email);
    }
  }
};

export { findUsersWithParticipationToRemind };
