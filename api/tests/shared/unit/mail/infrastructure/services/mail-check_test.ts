import { Resolver } from 'node:dns/promises';

import { expect } from 'chai';
import sinon from 'sinon';

import { mailCheck } from '../../../../../../src/shared/mail/infrastructure/services/mail-check.ts';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Infrastructure | Mailers | mail-check', function () {
  afterEach(function () {
    mailCheck.clearResolveMx();
  });

  describe('#assertEmailDomainHasMx', function () {
    it('resolves the MX records of the email domain', async function () {
      // given
      const resolveMx = sinon.stub().resolves([{ exchange: 'mx.example.net', priority: 10 }]);
      mailCheck.setResolveMx(resolveMx);

      // when
      const result = await mailCheck.assertEmailDomainHasMx('user@example.net');

      // then
      expect(result).to.equal(true);
      expect(resolveMx).to.have.been.calledOnceWithExactly('example.net');
    });

    it('rejects with the DNS error when the domain cannot be resolved', async function () {
      // given
      const dnsError = new Error('queryMx ENOTFOUND example.net');
      mailCheck.setResolveMx(sinon.stub().rejects(dnsError));

      // when
      const error = await catchErr(() => mailCheck.assertEmailDomainHasMx('user@example.net'))();

      // then
      expect(error).to.equal(dnsError);
    });
  });

  describe('#clearResolveMx', function () {
    it('restores the DNS resolver', async function () {
      // given
      const dnsResolveMx = sinon.stub(Resolver.prototype, 'resolveMx').resolves([]);
      const customResolveMx = sinon.stub().resolves([]);
      mailCheck.setResolveMx(customResolveMx);

      // when
      mailCheck.clearResolveMx();
      await mailCheck.assertEmailDomainHasMx('user@example.net');

      // then
      sinon.assert.notCalled(customResolveMx);
      expect(dnsResolveMx).to.have.been.calledOnceWithExactly('example.net');
    });
  });
});
