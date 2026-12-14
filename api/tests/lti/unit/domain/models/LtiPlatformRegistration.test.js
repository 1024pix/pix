import { expect } from 'chai';
import sinon from 'sinon';

import { InvalidLtiPlatformRegistrationError } from '../../../../../src/lti/domain/errors.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | LTI | Domain | Model | LtiPlatformRegistration', function () {
  describe('#fetchPlatformOpenIdConfig', function () {
    it('should fetch platform config using httpAgent', async function () {
      // given
      const ltiPlatformRegistration = domainBuilder.lti.buildLtiPlatformRegistration();
      const platformOpenIdConfig = Symbol('platformOpenIdConfig');
      const httpAgent = {
        get: sinon.stub().resolves({ data: platformOpenIdConfig, isSuccessful: true }),
      };

      // when
      await ltiPlatformRegistration.fetchPlatformOpenIdConfig({ httpAgent });

      // then
      expect(ltiPlatformRegistration.platformOpenIdConfig).to.equal(platformOpenIdConfig);
    });

    describe('when the request is not successful', function () {
      it('throws an InvalidLtiPlatformRegistrationError', async function () {
        // given
        const ltiPlatformRegistration = domainBuilder.lti.buildLtiPlatformRegistration();
        const httpAgent = {
          get: sinon.stub().resolves({ data: undefined, isSuccessful: false }),
        };

        // when
        const call = ltiPlatformRegistration.fetchPlatformOpenIdConfig({ httpAgent });

        // then
        await expect(call).to.be.rejectedWith(InvalidLtiPlatformRegistrationError);
      });
    });
  });

  describe('hasAccessToOrganization', function () {
    it('returns whether the platform has access to an organization', function () {
      // given
      const authorizedOrganizationIds = [123, 456];
      const ltiPlatformRegistration = domainBuilder.lti.buildLtiPlatformRegistration({
        platform: domainBuilder.lti.buildLtiPlatform({ organizationIds: authorizedOrganizationIds }),
      });

      // when
      const result1 = ltiPlatformRegistration.hasAccessToOrganization(123);
      const result2 = ltiPlatformRegistration.hasAccessToOrganization(456);
      const result3 = ltiPlatformRegistration.hasAccessToOrganization(789);

      // then
      expect(result1).to.be.true;
      expect(result2).to.be.true;
      expect(result3).to.be.false;
    });
  });
});
