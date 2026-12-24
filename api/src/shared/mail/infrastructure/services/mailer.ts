import Debug from 'debug';

import { config } from '../../../../../config/config.js';
import { logger } from '../../../infrastructure/utils/logger.js';
import { EmailingAttempt } from '../../domain/models/EmailingAttempt.ts';
import { MailingProviderInvalidEmailError } from '../../domain/models/MailingProviderInvalidEmailError.ts';
import { BrevoProvider } from '../providers/BrevoProvider.ts';
import type { MailingProvider, MailOptions } from '../providers/MailingProvider.ts';
import { MailpitProvider } from '../providers/MailpitProvider.ts';
import { mailCheck } from './mail-check.ts';

const { mailing } = config;
const debugEmail = Debug('pix:mailer:email');

type MailerDependencies = {
  mailCheck: Pick<typeof mailCheck, 'assertEmailDomainHasMx'>;
  mailingProvider: MailingProvider;
};

export function createMailingProvider(providerName: typeof mailing.provider): MailingProvider {
  switch (providerName) {
    case 'brevo':
      return new BrevoProvider();
    case 'mailpit':
      return new MailpitProvider();
  }
}

function _getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export class Mailer {
  readonly #providerName = mailing.provider;
  readonly #mailCheck: MailerDependencies['mailCheck'];
  readonly #mailingProvider: MailingProvider;

  constructor({ dependencies = {} }: { dependencies?: Partial<MailerDependencies> } = {}) {
    this.#mailCheck = dependencies.mailCheck ?? mailCheck;
    this.#mailingProvider = dependencies.mailingProvider ?? createMailingProvider(this.#providerName);
  }

  async sendEmail(options: MailOptions): Promise<EmailingAttempt> {
    debugEmail(options);

    if (!mailing.enabled) {
      return EmailingAttempt.success(options.to);
    }

    try {
      await this.#mailCheck.assertEmailDomainHasMx(options.to);
    } catch (err) {
      logger.warn({ err }, `Email is not valid '${options.to}'`);
      return EmailingAttempt.failure(options.to, EmailingAttempt.errorCode.INVALID_DOMAIN, _getErrorMessage(err));
    }

    try {
      await this.#mailingProvider.sendEmail(options);
    } catch (err) {
      logger.warn({ err }, `Could not send email to '${options.to}'`);

      if (err instanceof MailingProviderInvalidEmailError) {
        return EmailingAttempt.failure(options.to, EmailingAttempt.errorCode.INVALID_EMAIL, err.message);
      }

      return EmailingAttempt.failure(options.to, EmailingAttempt.errorCode.PROVIDER_ERROR, _getErrorMessage(err));
    }

    return EmailingAttempt.success(options.to);
  }

  get accountCreationTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.accountCreationTemplateId;
  }

  get passwordResetTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.passwordResetTemplateId;
  }

  get organizationInvitationTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.organizationInvitationTemplateId;
  }

  get organizationInvitationScoTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.organizationInvitationScoTemplateId;
  }

  get certificationCenterInvitationTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.certificationCenterInvitationTemplateId;
  }

  get certificationResultTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.certificationResultTemplateId;
  }

  get accountRecoveryTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.accountRecoveryTemplateId;
  }

  get emailVerificationCodeTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.emailVerificationCodeTemplateId;
  }

  get acquiredCleaResultTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.acquiredCleaResultTemplateId;
  }

  get targetProfileNotCertifiableTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.targetProfileNotCertifiableTemplateId;
  }

  get selfAccountDeletionTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.selfAccountDeletionTemplateId;
  }

  get warningConnectionTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.warningConnectionTemplateId;
  }

  get participationReminderTemplateId(): string | undefined {
    return mailing[this.#providerName].templates.participationReminderTemplateId;
  }
}

export const mailer = new Mailer();
