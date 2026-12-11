import type { I18n } from 'i18n';

import { getPixAppUrl } from '../../../../shared/domain/services/url-service.js';
import { EmailFactory } from '../../../../shared/mail/domain/models/EmailFactory.js';
import { mailer } from '../../../../shared/mail/infrastructure/services/mailer.js';
import type { Dependencies } from './index.js';

const NO_REPLY_PIX_REMINDER_EMAIL = 'ne-pas-repondre+relance@pix.fr';

const sendParticipationReminderEmails = async function ({
  participationReminderRepository,
  emailRepository,
}: Dependencies): Promise<void> {
  const today = new Date();
  const campaignParticipantsToRemind =
    await participationReminderRepository.findUsersWithCampaignParticipationToRemind(today);
  const combinedCourseParticipantsToRemind =
    await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(today);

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
        from: NO_REPLY_PIX_REMINDER_EMAIL,
        to: user.email,
        subject: i18n.__('participation-reminder-email.subject'),
        variables: {
          description: i18n.__('participation-reminder-email.params.description'),
          title: i18n.__('participation-reminder-email.params.title'),
          hello: i18n.__('participation-reminder-email.params.hello', { firstName: user.firstName }),
          content_1: i18n.__('participation-reminder-email.params.content_1'),
          content_2: i18n.__('participation-reminder-email.params.content_2'),
          content_3: i18n.__('participation-reminder-email.params.content_3'),
          action: i18n.__('participation-reminder-email.params.action'),
          actionUrl: getPixAppUrl(user.locale, { pathname: '/mes-parcours' }),
        },
      });
      await emailRepository.sendEmailAsync(email);
    }
  }
};

export { sendParticipationReminderEmails };
