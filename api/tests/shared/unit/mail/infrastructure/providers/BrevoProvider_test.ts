import type { Brevo } from '@getbrevo/brevo';
import { expect } from 'chai';
import sinon, { type SinonStub } from 'sinon';

import { MailingProviderInvalidEmailError } from '../../../../../../src/shared/mail/domain/models/MailingProviderInvalidEmailError.ts';
import { BrevoProvider } from '../../../../../../src/shared/mail/infrastructure/providers/BrevoProvider.ts';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Class | BrevoProvider', function () {
  describe('#sendEmail', function () {
    const options = {
      from: 'no-reply@example.net',
      to: 'user@example.net',
      fromName: 'Ne pas repondre',
      subject: 'Creation de compte',
      template: '129291',
    };

    const expectedPayload = {
      to: [{ email: 'user@example.net' }],
      sender: { name: 'Ne pas repondre', email: 'no-reply@example.net' },
      subject: 'Creation de compte',
      templateId: 129291,
      headers: { 'content-type': 'application/json', accept: 'application/json' },
    };

    let sendTransacEmail: SinonStub<[Brevo.SendTransacEmailRequest], Promise<unknown>>;
    let mailingProvider: BrevoProvider;

    beforeEach(function () {
      sendTransacEmail = sinon.stub<[Brevo.SendTransacEmailRequest], Promise<unknown>>().resolves();
      mailingProvider = new BrevoProvider({ client: { transactionalEmails: { sendTransacEmail } } });
    });

    it('should call the given brevo api instance', async function () {
      // when
      await mailingProvider.sendEmail(options);

      // then
      expect(sendTransacEmail).to.have.been.calledOnceWithExactly(expectedPayload);
    });

    it('should add tags when it is not a empty array', async function () {
      // when
      await mailingProvider.sendEmail({ ...options, tags: ['TEST'] });

      // then
      expect(sendTransacEmail).to.have.been.calledOnceWithExactly({ ...expectedPayload, tags: ['TEST'] });
    });

    for (const tags of [null, []]) {
      it(`should not add tags when it is ${JSON.stringify(tags)}`, async function () {
        // when
        await mailingProvider.sendEmail({ ...options, tags });

        // then
        expect(sendTransacEmail).to.have.been.calledOnceWithExactly(expectedPayload);
      });
    }

    it('should send the variables as params', async function () {
      // when
      await mailingProvider.sendEmail({ ...options, variables: { firstName: 'Ada' } });

      // then
      expect(sendTransacEmail).to.have.been.calledOnceWithExactly({ ...expectedPayload, params: { firstName: 'Ada' } });
    });

    it('should not send a template id when there is no template', async function () {
      // when
      await mailingProvider.sendEmail({ ...options, template: undefined });

      // then
      sinon.assert.calledOnce(sendTransacEmail);
      expect(sendTransacEmail.firstCall.args[0]).to.not.have.property('templateId');
    });

    context('when email sending fails with code invalid_parameter', function () {
      it('should throw a MailingProviderInvalidEmailError with provider message', async function () {
        // given
        sendTransacEmail.rejects({ body: { code: 'invalid_parameter', message: 'email is not valid in to' } });

        // when
        const error = await catchErr(() => mailingProvider.sendEmail(options))();

        // then
        expect(error).to.be.instanceof(MailingProviderInvalidEmailError);
        expect(error.message).to.equal('email is not valid in to');
      });
    });

    context('when the invalid_parameter error has no usable message', function () {
      it('should still throw a MailingProviderInvalidEmailError', async function () {
        // given
        sendTransacEmail.rejects({ body: { code: 'invalid_parameter', message: null } });

        // when
        const error = await catchErr(() => mailingProvider.sendEmail(options))();

        // then
        expect(error).to.be.instanceof(MailingProviderInvalidEmailError);
      });
    });

    context('when an underlying infrastructure error is thrown', function () {
      it('should rethrow the same error', async function () {
        // given
        const infrastructureError = new Error('Error: write EPROTO routines:ssl3_read_bytes:tlsv1');
        sendTransacEmail.rejects(infrastructureError);

        // when
        const error = await catchErr(() => mailingProvider.sendEmail(options))();

        // then
        expect(error).to.equal(infrastructureError);
      });
    });
  });
});
