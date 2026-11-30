import { expect } from 'chai';

import { UnauthorizedLtiOrganizationsError } from '../../../../../src/lti/domain/errors.js';
import { LtiDeepLinkingAccessToken } from '../../../../../src/lti/domain/models/LtiDeepLinkingAccessToken.js';
import { usecases } from '../../../../../src/lti/domain/usecases/index.js';
import { databaseBuilder } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';

describe('Integration | LTI | Domain | Usecases | authenticateDeepLinking', function () {
  const audience = 'https://orga.pix.fr';
  let organization1Id, organization2aId, organization2bId, organization4Id;
  let registration;

  beforeEach(async function () {
    organization1Id = databaseBuilder.factory.buildOrganization({
      type: 'SCO',
      externalId: 'ORGA1',
    }).id;
    organization2aId = databaseBuilder.factory.buildOrganization({
      type: 'SCO',
      externalId: 'ORGA2',
    }).id;
    organization2bId = databaseBuilder.factory.buildOrganization({
      type: 'SCO',
      externalId: 'ORGA2',
    }).id;
    databaseBuilder.factory.buildOrganization({
      type: 'SCO',
      externalId: 'ORGA3',
    }).id;
    organization4Id = databaseBuilder.factory.buildOrganization({
      type: 'SCO',
      externalId: 'ORGA4',
    }).id;

    const platformData = databaseBuilder.factory.buildLtiPlatform({
      issuer: 'https://moodle.example.net',
      organizationIds: [organization1Id, organization2aId, organization2bId, organization4Id],
    });
    const platform = domainBuilder.lti.buildLtiPlatform(platformData);
    const registrationData = databaseBuilder.factory.buildLtiPlatformRegistration({
      platformId: platformData.id,
    });
    registration = domainBuilder.lti.buildLtiPlatformRegistration({ ...registrationData, platform });

    await databaseBuilder.commit();
  });

  it('returns a deep linking accessToken', async function () {
    // given
    const { clientId } = registration;
    const deepLinkingSettings = { some_prop: 'some value' };
    const organizationExternalIds = ['ORGA1', 'ORGA2', 'UNKNOWN123', 'ORGA3'];

    // when
    const ltiDeepLinkingAccessToken = await usecases.authenticateDeepLinking({
      organizationExternalIds,
      registration,
      deepLinkingSettings,
      audience,
    });

    // then
    expect(ltiDeepLinkingAccessToken).to.be.instanceOf(LtiDeepLinkingAccessToken);
    expect(ltiDeepLinkingAccessToken).to.deep.contain({
      organizationIds: [organization1Id, organization2aId, organization2bId],
      clientId,
      deepLinkingSettings: { some_prop: 'some value' },
      scope: 'lti-campaigns:read',
      audience,
    });
    expect(ltiDeepLinkingAccessToken).to.have.property('sessionId').that.is.a('string');
  });

  describe('when platform does not provide external organization ids', function () {
    it('returns an access token with all authorized organizations', async function () {
      // given
      const organizationExternalIds = [];

      // when
      const ltiDeepLinkingAccessToken = await usecases.authenticateDeepLinking({
        organizationExternalIds,
        registration,
        deepLinkingSettings: {},
        audience,
      });

      // then
      expect(ltiDeepLinkingAccessToken).to.be.instanceOf(LtiDeepLinkingAccessToken);
      expect(ltiDeepLinkingAccessToken).to.deep.contain({
        organizationIds: [organization1Id, organization2aId, organization2bId, organization4Id],
      });
    });
  });

  describe('when platform only provides unauthorized external ids', function () {
    it('throws an UnauthorizedLtiOrganizationsError', async function () {
      // given
      const organizationExternalIds = ['UNKNOWN123', 'ORGA3'];

      // when
      const result = usecases.authenticateDeepLinking({
        organizationExternalIds,
        registration,
        deepLinkingSettings: {},
        audience,
      });

      // then
      await expect(result).rejectedWith(UnauthorizedLtiOrganizationsError);
    });
  });
});
