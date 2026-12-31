import { createTransport } from 'nodemailer';

import { config } from '../../../../../config/config.js';

type SmtpContent = {
  from: string;
  to: string;
  subject?: string;
  text?: string;
  html?: string;
};

type SmtpTransporter = {
  sendMail(options: SmtpContent): Promise<unknown>;
};

export class SmtpMailer {
  readonly #transporter: SmtpTransporter;

  constructor({ transporter = createTransport(config.mailing.smtpUrl) }: { transporter?: SmtpTransporter } = {}) {
    this.#transporter = transporter;
  }

  async sendEmail({ from, fromName, to, subject, text, html }: SmtpContent & { fromName: string }): Promise<void> {
    if (!config.mailing.enabled) {
      return;
    }

    const transporterOptions = {
      from: `"${fromName}" ${from}`,
      to,
      subject,
      text,
      html,
    };
    await this.#transporter.sendMail(transporterOptions);
  }
}
