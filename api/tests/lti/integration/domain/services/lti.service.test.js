import { createPublicKey } from 'node:crypto';

import { expect } from 'chai';
import jsonwebtoken from 'jsonwebtoken';
import nock from 'nock';

import { InvalidLtiPlatformRegistrationError } from '../../../../../src/lti/domain/errors.js';
import { ltiService } from '../../../../../src/lti/domain/services/lti.service.js';
import { databaseBuilder } from '../../../../tooling/databases.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';

describe('Integration | LTI | Domain | Services | LTI', function () {
  describe('discoverLtiPlatform', function () {
    let ltiPlatform;

    beforeEach(async function () {
      ltiPlatform = domainBuilder.lti.buildLtiPlatform(databaseBuilder.factory.buildLtiPlatform());
      await databaseBuilder.commit();
    });

    it('discovers and validates platform’s open ID configuration', async function () {
      // given
      const { platformOpenIdConfig, platformOpenIdConfigUrl } =
        domainBuilder.lti.buildLtiPlatformRegistrationWithPlatformConfig();

      const { origin: platformOpenIdConfigOrigin, pathname: platformOpenIdConfigPathname } = new URL(
        platformOpenIdConfigUrl,
      );
      nock(platformOpenIdConfigOrigin).get(platformOpenIdConfigPathname).reply(200, platformOpenIdConfig);

      // when
      const result = await ltiService.discoverLtiPlatform(platformOpenIdConfigUrl);

      // then
      expect(result.ltiPlatform).to.deepEqualInstance(ltiPlatform);
      expect(result.platformConfiguration).to.deep.equal(platformOpenIdConfig);
    });

    describe('when fetching platform configuration fails', function () {
      it('throws InvalidLtiPlatformRegistrationError', async function () {
        // given
        const { platformOpenIdConfigUrl } = domainBuilder.lti.buildLtiPlatformRegistrationWithPlatformConfig();

        const { origin: platformOpenIdConfigOrigin, pathname: platformOpenIdConfigPathname } = new URL(
          platformOpenIdConfigUrl,
        );
        nock(platformOpenIdConfigOrigin).get(platformOpenIdConfigPathname).reply(500);

        // when
        const result = ltiService.discoverLtiPlatform(platformOpenIdConfigUrl);

        // then
        await expect(result).to.be.rejectedWith(
          InvalidLtiPlatformRegistrationError,
          'Could not fetch platform configuration',
        );
      });
    });

    describe('when platform configuration is invalid', function () {
      it('throws InvalidLtiPlatformRegistrationError', async function () {
        // given
        const { platformOpenIdConfigUrl } = domainBuilder.lti.buildLtiPlatformRegistrationWithPlatformConfig();

        const { origin: platformOpenIdConfigOrigin, pathname: platformOpenIdConfigPathname } = new URL(
          platformOpenIdConfigUrl,
        );
        nock(platformOpenIdConfigOrigin)
          .get(platformOpenIdConfigPathname)
          .reply(200, { name: 'invalid configuration' });

        // when
        const result = ltiService.discoverLtiPlatform(platformOpenIdConfigUrl);

        // then
        await expect(result).to.be.rejectedWith(
          InvalidLtiPlatformRegistrationError,
          'Invalid LTI platform configuration',
        );
      });
    });

    describe('when platform configuration URL origin is different from issuer', function () {
      it('throws InvalidLtiPlatformRegistrationError', async function () {
        // given
        const { platformOpenIdConfig, platformOpenIdConfigUrl } =
          domainBuilder.lti.buildLtiPlatformRegistrationWithPlatformConfig();

        const { pathname: platformOpenIdConfigPathname } = new URL(platformOpenIdConfigUrl);
        nock('https://moodle.different.net').get(platformOpenIdConfigPathname).reply(200, platformOpenIdConfig);

        // when
        const result = ltiService.discoverLtiPlatform(
          new URL(platformOpenIdConfigPathname, 'https://moodle.different.net').href,
        );

        // then
        await expect(result).to.be.rejectedWith(
          InvalidLtiPlatformRegistrationError,
          'Inconsistent LTI platform configuration URL',
        );
      });
    });

    describe('when issuer is not authorized', function () {
      it('throws InvalidLtiPlatformRegistrationError', async function () {
        // given
        const platformOpenIdConfigUrl = 'https://moodle.unauthorized.net/mod/lti/openid-configuration.php';
        const { platformOpenIdConfig } = domainBuilder.lti.buildLtiPlatformRegistrationWithPlatformConfig({
          platformOpenIdConfigUrl,
        });

        const { origin: platformOpenIdConfigOrigin, pathname: platformOpenIdConfigPathname } = new URL(
          platformOpenIdConfigUrl,
        );
        nock(platformOpenIdConfigOrigin).get(platformOpenIdConfigPathname).reply(200, platformOpenIdConfig);

        // when
        const result = ltiService.discoverLtiPlatform(platformOpenIdConfigUrl);

        // then
        await expect(result).to.be.rejectedWith(
          InvalidLtiPlatformRegistrationError,
          'Unauthorized LTI platform issuer',
        );
      });
    });
  });

  describe('createPixToolConfiguration', function () {
    it('creates Pix LTI tool configuration', function () {
      // given
      const expectedPixToolConfiguration = {
        response_types: ['id_token'],
        jwks_uri: 'https://auth.test.pix.fr/api/lti/keys',
        initiate_login_uri: 'https://auth.test.pix.fr/api/lti/init',
        grant_types: ['client_credentials', 'implicit'],
        redirect_uris: [
          'https://orga.test.pix.fr/api/lti/deep-linking',
          'https://app.test.pix.fr/api/lti/resource-link',
        ],
        application_type: 'web',
        token_endpoint_auth_method: 'private_key_jwt',
        client_name: 'Pix',
        logo_uri: 'https://app.pix.fr/images/pix-logo.svg',
        scope: [
          'https://purl.imsglobal.org/spec/lti-ags/scope/score',
          'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
          'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
          'https://purl.imsglobal.org/spec/lti-nrps/scope/contextmembership.readonly',
        ].join(' '),
        'https://purl.imsglobal.org/spec/lti-tool-configuration': {
          target_link_uri: 'https://app.test.pix.fr/api/lti/resource-link',
          domain: 'app.test.pix.fr',
          description: 'Intégration avec la plateforme Pix',
          messages: [
            {
              type: 'LtiDeepLinkingRequest',
              target_link_uri: 'https://orga.test.pix.fr/api/lti/deep-linking',
            },
          ],
          claims: ['sub', 'iss', 'name', 'family_name', 'given_name', 'email'],
          custom_parameters: {},
        },
      };

      // when
      const pixToolConfiguration = ltiService.createPixToolConfiguration();

      // then
      expect(pixToolConfiguration).to.deep.equal(expectedPixToolConfiguration);
    });

    describe('when isDevelopmentPlatform is true', function () {
      it('adds custom claims with external organization ids', function () {
        // given
        const expectedPixToolConfiguration = {
          response_types: ['id_token'],
          jwks_uri: 'https://auth.test.pix.fr/api/lti/keys',
          initiate_login_uri: 'https://auth.test.pix.fr/api/lti/init',
          grant_types: ['client_credentials', 'implicit'],
          redirect_uris: [
            'https://orga.test.pix.fr/api/lti/deep-linking',
            'https://app.test.pix.fr/api/lti/resource-link',
          ],
          application_type: 'web',
          token_endpoint_auth_method: 'private_key_jwt',
          client_name: 'Pix',
          logo_uri: 'https://app.pix.fr/images/pix-logo.svg',
          scope: [
            'https://purl.imsglobal.org/spec/lti-ags/scope/score',
            'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
            'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
            'https://purl.imsglobal.org/spec/lti-nrps/scope/contextmembership.readonly',
          ].join(' '),
          'https://purl.imsglobal.org/spec/lti-tool-configuration': {
            target_link_uri: 'https://app.test.pix.fr/api/lti/resource-link',
            domain: 'app.test.pix.fr',
            description: 'Intégration avec la plateforme Pix',
            messages: [
              {
                type: 'LtiDeepLinkingRequest',
                target_link_uri: 'https://orga.test.pix.fr/api/lti/deep-linking',
              },
            ],
            claims: ['sub', 'iss', 'name', 'family_name', 'given_name', 'email'],
            custom_parameters: {
              pix_orgas: 'SCO_SIECLE_MANAGING,SCO_NOT_MANAGING',
            },
          },
        };

        // when
        const pixToolConfiguration = ltiService.createPixToolConfiguration({ isDevelopmentPlatform: true });

        // then
        expect(pixToolConfiguration).to.deep.equal(expectedPixToolConfiguration);
      });
    });
  });

  describe('getAccessToken', function () {
    const scope = 'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem';
    let registration;

    beforeEach(function () {
      registration = domainBuilder.lti.buildLtiPlatformRegistration({
        platform: domainBuilder.lti.buildLtiPlatform({ issuer: 'https://moodle.example.net' }),
      });
      registration.platformOpenIdConfig = { token_endpoint: 'https://moodle.example.net/mod/lti/token.php' };
    });

    it('requests an access token to the platform with a client assertion signed with the tool key', async function () {
      // given
      let requestBody;
      nock('https://moodle.example.net')
        .post('/mod/lti/token.php', (body) => {
          requestBody = body;
          return true;
        })
        .reply(200, { token_type: 'Bearer', access_token: 'platform-access-token', expires_in: 3600 });

      // when
      const accessToken = await ltiService.getAccessToken({ scope, registration });

      // then
      expect(accessToken).to.deep.equal({
        token_type: 'Bearer',
        access_token: 'platform-access-token',
        expires_in: 3600,
      });
      expect(requestBody).to.include({
        grant_type: 'client_credentials',
        client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
        scope,
      });
      const clientAssertion = jsonwebtoken.verify(
        requestBody.client_assertion,
        createPublicKey({ key: registration.publicKey, format: 'jwk' }),
      );
      expect(clientAssertion).to.include({
        iss: 'https://moodle.example.net',
        sub: registration.clientId,
        aud: 'https://moodle.example.net/mod/lti/token.php',
      });
    });

    describe('when the platform does not deliver an access token', function () {
      it('returns null', async function () {
        // given
        nock('https://moodle.example.net').post('/mod/lti/token.php').reply(401, 'invalid client');

        // when
        const accessToken = await ltiService.getAccessToken({ scope, registration });

        // then
        expect(accessToken).to.be.null;
      });
    });
  });

  describe('deserializeDeepLinkingCustomClaims', function () {
    it('deserializes organization external ids', function () {
      // given
      const customClaims = { pix_orgas: 'EXTERNAL_ID_123 , EXTERNAL_ID_456,', other: 'discarded' };

      // when
      const result = ltiService.deserializeDeepLinkingCustomClaims(customClaims);

      // then
      expect(result).to.deep.equal({
        organizationExternalIds: ['EXTERNAL_ID_123', 'EXTERNAL_ID_456'],
      });
    });

    describe('when pix_orgas is missing', function () {
      it('returns an empty array for organization external ids', function () {
        // given
        const customClaims = { other: 'discarded' };

        // when
        const result = ltiService.deserializeDeepLinkingCustomClaims(customClaims);

        // then
        expect(result).to.deep.equal({
          organizationExternalIds: [],
        });
      });
    });
  });

  describe('getFrameAncestorsDirective', function () {
    it('returns a frame-ancestors CSP directive according to authorized platforms', async function () {
      // given
      databaseBuilder.factory.buildLtiPlatform({ issuer: 'https://moodle1.example.net' });
      databaseBuilder.factory.buildLtiPlatform({ issuer: 'https://some.other.platform.tld/issuer/path' });
      databaseBuilder.factory.buildLtiPlatform({ issuer: 'https://moodle2.example.net' });
      await databaseBuilder.commit();

      // when
      const frameAncestorsDirective = await ltiService.getFrameAncestorsDirective();

      // then
      expect(frameAncestorsDirective).to.equal(
        'frame-ancestors https://moodle1.example.net https://moodle2.example.net https://some.other.platform.tld;',
      );
    });

    describe('when no platforms are authorized', function () {
      it("returns a frame-ancestors CSP directive set to 'none'", async function () {
        // when
        const frameAncestorsDirective = await ltiService.getFrameAncestorsDirective();

        // then
        expect(frameAncestorsDirective).to.equal("frame-ancestors 'none';");
      });
    });
  });
});
