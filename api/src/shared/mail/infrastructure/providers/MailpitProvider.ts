import { SmtpMailer } from '../services/smtp-mailer.ts';
import type { MailingProvider, MailOptions } from './MailingProvider.ts';

type SimpleSmtpMailer = Pick<SmtpMailer, 'sendEmail'>;

export class MailpitProvider implements MailingProvider {
  readonly #smtpMailer: SimpleSmtpMailer;

  constructor({ smtpMailer = new SmtpMailer() }: { smtpMailer?: SimpleSmtpMailer } = {}) {
    this.#smtpMailer = smtpMailer;
  }

  async sendEmail({ from, fromName, to, subject, template, variables }: MailOptions): Promise<void> {
    const text = JSON.stringify({ templateId: template, ...variables }, null, 2);
    const payload = { from, fromName, to, subject, text };

    await this.#smtpMailer.sendEmail(payload);
  }
}
