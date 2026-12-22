import { expect } from 'chai';
import sinon from 'sinon';

import { MailpitProvider } from '../../../../../../src/shared/mail/infrastructure/providers/MailpitProvider.ts';

describe('Unit | Class | MailpitProvider', function () {
  describe('#sendEmail', function () {
    it('calls the given smtp mailer client with the correct payload', async function () {
      // given
      const smtpMailer = { sendEmail: sinon.stub().resolves() };
      const mailingProvider = new MailpitProvider({ smtpMailer });

      // when
      await mailingProvider.sendEmail({
        from: 'no-reply@example.net',
        to: 'user@example.net',
        fromName: 'Ne pas repondre',
        subject: 'Creation de compte',
        template: '129291',
        variables: { foo: 'bar' },
      });

      // then
      expect(smtpMailer.sendEmail).to.have.been.calledOnceWithExactly({
        from: 'no-reply@example.net',
        to: 'user@example.net',
        fromName: 'Ne pas repondre',
        subject: 'Creation de compte',
        text: '{\n  "templateId": "129291",\n  "foo": "bar"\n}',
      });
    });
  });
});
