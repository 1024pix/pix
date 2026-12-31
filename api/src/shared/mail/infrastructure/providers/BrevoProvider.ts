import { type Brevo, BrevoClient } from '@getbrevo/brevo';
import { z } from 'zod';

import { config } from '../../../../../config/config.js';
import { MailingProviderInvalidEmailError } from '../../domain/models/MailingProviderInvalidEmailError.ts';
import type { MailingProvider, MailOptions } from './MailingProvider.ts';

const { mailing } = config;

type TransactionalEmailClient = {
  transactionalEmails: {
    sendTransacEmail(payload: Brevo.SendTransacEmailRequest): Promise<unknown>;
  };
};

const InvalidParameterErrorSchema = z.object({
  body: z.object({
    code: z.literal('invalid_parameter'),
    message: z.string().optional().catch(undefined),
  }),
});

function _formatPayload({
  to,
  fromName,
  from,
  subject,
  template,
  variables,
  tags,
}: MailOptions): Brevo.SendTransacEmailRequest {
  const payload: Brevo.SendTransacEmailRequest = {
    to: [{ email: to }],
    sender: { name: fromName, email: from },
    subject,
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
    },
  };

  if (template) {
    payload.templateId = parseInt(template);
  }
  if (variables) {
    payload.params = variables;
  }
  if (tags?.length) {
    payload.tags = tags;
  }

  return payload;
}

export class BrevoProvider implements MailingProvider {
  readonly #client: TransactionalEmailClient;

  constructor({
    client = new BrevoClient({ apiKey: mailing.brevo.apiKey }),
  }: { client?: TransactionalEmailClient } = {}) {
    this.#client = client;
  }

  async sendEmail(options: MailOptions): Promise<void> {
    const payload = _formatPayload(options);
    try {
      await this.#client.transactionalEmails.sendTransacEmail(payload);
    } catch (err) {
      const invalidParameterError = InvalidParameterErrorSchema.safeParse(err);
      if (invalidParameterError.success) {
        throw new MailingProviderInvalidEmailError(invalidParameterError.data.body.message);
      }

      throw err;
    }
  }
}
