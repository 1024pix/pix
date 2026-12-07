import type { I18n } from 'i18n';

import { getPixAppUrl } from '../../../../shared/domain/services/url-service.js';
import { EmailFactory } from '../../../../shared/mail/domain/models/EmailFactory.js';
import { mailer } from '../../../../shared/mail/infrastructure/services/mailer.js';
import type { Dependencies } from './index.js';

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
    const i18n = factory.i18n as I18n;
    for (const user of users) {
      const email = factory.buildEmail({
        template: mailer.participationReminderTemplateId as string,
        from: 'ne-pas-repondre+relance@pix.fr',
        to: user.email,
        subject: i18n.__('participation-reminder-email.subject'),
        variables: {
          description: '',
          title: i18n.__('participation-reminder-email.params.title'),
          hello: i18n.__('participation-reminder-email.params.hello', { firstName: user.firstName }),
          content: i18n.__('participation-reminder-email.params.content'),
          action: i18n.__('participation-reminder-email.params.action'),
          actionUrl: getPixAppUrl(user.locale, { pathname: '/mes-parcours' }),
        },
      });
      await emailRepository.sendEmailAsync(email);
    }
  }
};

export { findUsersWithParticipationToRemind };
