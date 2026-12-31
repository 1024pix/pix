import { expect } from 'chai';
import sinon, { type SinonStub } from 'sinon';

import { config } from '../../../../../../config/config.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { EmailingAttempt } from '../../../../../../src/shared/mail/domain/models/EmailingAttempt.ts';
import { MailingProviderInvalidEmailError } from '../../../../../../src/shared/mail/domain/models/MailingProviderInvalidEmailError.ts';
import { BrevoProvider } from '../../../../../../src/shared/mail/infrastructure/providers/BrevoProvider.ts';
import type { MailOptions } from '../../../../../../src/shared/mail/infrastructure/providers/MailingProvider.ts';
import { MailpitProvider } from '../../../../../../src/shared/mail/infrastructure/providers/MailpitProvider.ts';
import { createMailingProvider, Mailer } from '../../../../../../src/shared/mail/infrastructure/services/mailer.ts';

const { mailing } = config;

describe('Unit | Infrastructure | Mailers | mailer', function () {
  let mailCheck: { assertEmailDomainHasMx: SinonStub<[string], Promise<boolean>> };
  let mailingProvider: { sendEmail: SinonStub<[MailOptions], Promise<void>> };

  beforeEach(function () {
    mailCheck = {
      assertEmailDomainHasMx: sinon.stub<[string], Promise<boolean>>(),
    };
    mailingProvider = {
      sendEmail: sinon.stub<[MailOptions], Promise<void>>().resolves(),
    };
    sinon.stub(mailing, 'provider').value('brevo');
  });

  describe('createMailingProvider', function () {
    it('creates the brevo provider', function () {
      expect(createMailingProvider('brevo')).to.be.instanceof(BrevoProvider);
    });

    it('creates the mailpit provider', function () {
      expect(createMailingProvider('mailpit')).to.be.instanceof(MailpitProvider);
    });
  });

  describe('template ids', function () {
    const templateIdNames = [
      'accountCreationTemplateId',
      'accountRecoveryTemplateId',
      'acquiredCleaResultTemplateId',
      'certificationCenterInvitationTemplateId',
      'certificationResultTemplateId',
      'emailVerificationCodeTemplateId',
      'organizationInvitationTemplateId',
      'organizationInvitationScoTemplateId',
      'participationReminderTemplateId',
      'passwordResetTemplateId',
      'selfAccountDeletionTemplateId',
      'targetProfileNotCertifiableTemplateId',
      'warningConnectionTemplateId',
    ] as const;

    for (const templateIdName of templateIdNames) {
      it(`returns the configured ${templateIdName} with brevo`, function () {
        // given
        sinon.stub(mailing.brevo.templates, templateIdName).value(`brevo-${templateIdName}`);

        // when
        const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });

        // then
        expect(mailer[templateIdName]).to.equal(`brevo-${templateIdName}`);
      });

      it(`returns no ${templateIdName} with mailpit`, function () {
        // given
        sinon.stub(mailing, 'provider').value('mailpit');

        // when
        const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });

        // then
        expect(mailer[templateIdName]).to.equal(undefined);
      });
    }
  });

  describe('#sendEmail', function () {
    context('when mailing is disabled', function () {
      it('should resolve immediately and return a skip status', async function () {
        //given
        _disableMailing();

        const options = {
          from: 'bob.dylan@example.net',
          to: 'test@example.net',
          fromName: 'Ne Pas Repondre',
          subject: 'Creation de compte',
          template: '129291',
        };

        const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });

        // when
        const result = await mailer.sendEmail(options);

        // then
        expect(result).to.deep.equal(EmailingAttempt.success('test@example.net'));
        sinon.assert.notCalled(mailingProvider.sendEmail);
      });
    });

    context('when mailing is enabled', function () {
      const recipient = 'test@example.net';

      for (const { provider, Provider } of [
        { provider: 'brevo', Provider: BrevoProvider },
        { provider: 'mailpit', Provider: MailpitProvider },
      ]) {
        it(`sends the email with the configured ${provider} provider by default`, async function () {
          // given
          _enableMailing();
          sinon.stub(mailing, 'provider').value(provider);
          mailCheck.assertEmailDomainHasMx.withArgs(recipient).resolves(true);
          const sendEmail = sinon.stub(Provider.prototype, 'sendEmail').resolves();
          const options = { from: 'no-reply@example.net', fromName: 'Ne Pas Repondre', to: recipient };

          // when
          await new Mailer({ dependencies: { mailCheck } }).sendEmail(options);

          // then
          expect(sendEmail).to.have.been.calledOnceWithExactly(options);
        });
      }

      context('when email check succeed', function () {
        it('should send email and return a success status', async function () {
          // given
          _enableMailing();
          mailCheck.assertEmailDomainHasMx.withArgs(recipient).resolves(true);

          const from = 'no-reply@example.net';
          const options = {
            from,
            to: recipient,
            fromName: 'Ne Pas Repondre',
            subject: 'Creation de compte',
            template: '129291',
          };
          const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });

          // when
          const result = await mailer.sendEmail(options);

          // then
          sinon.assert.calledWith(mailingProvider.sendEmail, options);
          expect(result).to.deep.equal(EmailingAttempt.success('test@example.net'));
        });
      });

      context('when email is invalid', function () {
        it('should log a warning, and return an error status', async function () {
          // given
          _enableMailing();

          const expectedError = new Error('fail');
          mailCheck.assertEmailDomainHasMx.withArgs(recipient).rejects(expectedError);

          sinon.stub(logger, 'warn');
          const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });

          // when
          const result = await mailer.sendEmail({
            from: 'no-reply@example.net',
            fromName: 'Ne Pas Repondre',
            to: recipient,
          });

          // then
          expect(logger.warn).to.have.been.calledWithExactly(
            { err: expectedError },
            "Email is not valid 'test@example.net'",
          );
          expect(result).to.deep.equal(
            EmailingAttempt.failure('test@example.net', EmailingAttempt.errorCode.INVALID_DOMAIN, 'fail'),
          );
        });
      });

      context('when emailing fails', function () {
        it('should log a warning and return an error status', async function () {
          // given
          _enableMailing();
          mailCheck.assertEmailDomainHasMx.withArgs(recipient).resolves(true);

          sinon.stub(logger, 'warn');
          const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });
          const error = new Error('fail');
          mailingProvider.sendEmail.rejects(error);

          // when
          const result = await mailer.sendEmail({
            from: 'no-reply@example.net',
            fromName: 'Ne Pas Repondre',
            to: recipient,
          });

          // then
          expect(logger.warn).to.have.been.calledOnceWith({ err: error }, "Could not send email to 'test@example.net'");
          expect(result).to.deep.equal(
            EmailingAttempt.failure('test@example.net', EmailingAttempt.errorCode.PROVIDER_ERROR, 'fail'),
          );
        });
      });

      context('when the mailing provider fails to send an email', function () {
        context('when an invalid_parameter code is returned', function () {
          it('logs a warning and return a MailingProviderInvalidEmailError error', async function () {
            // Given
            _enableMailing();
            const invalidEmailRecipient = 'invalid@email.net';
            mailCheck.assertEmailDomainHasMx.withArgs(invalidEmailRecipient).resolves(true);

            const mailer = new Mailer({ dependencies: { mailCheck, mailingProvider } });
            const error = new MailingProviderInvalidEmailError('Mailing provider invalid email error message');
            mailingProvider.sendEmail.rejects(error);
            sinon.stub(logger, 'warn');

            // When
            const result = await mailer.sendEmail({
              from: 'no-reply@example.net',
              fromName: 'Ne Pas Repondre',
              to: invalidEmailRecipient,
            });

            // Then
            expect(logger.warn).to.have.been.calledOnceWith(
              { err: error },
              `Could not send email to '${invalidEmailRecipient}'`,
            );
            expect(result).to.deep.equal(
              EmailingAttempt.failure(
                invalidEmailRecipient,
                EmailingAttempt.errorCode.INVALID_EMAIL,
                'Mailing provider invalid email error message',
              ),
            );
          });
        });
      });
    });
  });
});

function _disableMailing() {
  sinon.stub(mailing, 'enabled').value(false);
}

function _enableMailing() {
  sinon.stub(mailing, 'enabled').value(true);
}
