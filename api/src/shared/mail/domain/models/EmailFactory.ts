import type { I18n } from 'i18n';

import { getI18n } from '../../../infrastructure/i18n/i18n.js';
import { Email, type EmailProps } from './Email.ts';

const NO_REPLY_PIX_EMAIL = 'ne-pas-repondre@pix.fr';

type EmailParameters = Omit<EmailProps, 'from' | 'fromName'> & {
  from?: string;
  fromName?: string;
};

/**
 * Factory class to create Email instances.
 */
export class EmailFactory {
  readonly app: string;
  readonly i18n: I18n;

  /**
   * @param options.app - The application name. (pix-app, pix-certif...)
   * @param options.locale - The locale for i18n.
   */
  constructor({ app, locale }: { app: string; locale: string }) {
    this.app = app;
    this.i18n = getI18n(locale);
  }

  /**
   * Builds an Email instance, sent by default from the no-reply address and the sender name of the application.
   *
   * @throws {Error} If emailParameters are not provided.
   */
  buildEmail(emailParameters: EmailParameters): Email {
    const { i18n, app } = this;

    if (!emailParameters) {
      throw new Error('Email parameters are required.');
    }

    return new Email({
      template: emailParameters.template,
      from: emailParameters.from || NO_REPLY_PIX_EMAIL,
      fromName: emailParameters.fromName || i18n.__(`email-sender-name.${app}`),
      subject: emailParameters.subject,
      to: emailParameters.to,
      variables: emailParameters.variables,
      tags: emailParameters.tags,
    });
  }
}
