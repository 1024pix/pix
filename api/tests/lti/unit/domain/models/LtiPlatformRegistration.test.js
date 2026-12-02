import { expect } from 'chai';
import sinon from 'sinon';

import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | LTI | Domain | Model | LtiPlatformRegistration', function () {
  describe('#fetchPlatformOpenIdConfig', function () {
    it('should fetch platform config using httpAgent', async function () {
      // given
      const ltiPlatformRegistration = domainBuilder.lti.buildLtiPlatformRegistration();
      const platformOpenIdConfig = Symbol('platformOpenIdConfig');
      const httpAgent = {
        get: sinon.stub().resolves({ data: platformOpenIdConfig }),
      };

      // when
      await ltiPlatformRegistration.fetchPlatformOpenIdConfig({ httpAgent });

      // then
      expect(ltiPlatformRegistration.platformOpenIdConfig).to.equal(platformOpenIdConfig);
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
      const result1 = ltiPlatformRegistration.hasAccessToOrganization({ id: 123 });
      const result2 = ltiPlatformRegistration.hasAccessToOrganization({ id: 456 });
      const result3 = ltiPlatformRegistration.hasAccessToOrganization({ id: 789 });

      // then
      expect(result1).to.be.true;
      expect(result2).to.be.true;
      expect(result3).to.be.false;
    });
  });
});
