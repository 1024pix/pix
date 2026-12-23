import type { Request } from '@hapi/hapi';
import { expect } from 'chai';
import { parseSetCookie, stringifyCookie } from 'cookie';
import jsonwebtoken, { type JwtHeader, type JwtPayload } from 'jsonwebtoken';
import ms from 'ms';

import { config } from '../../../../../../config/config.js';
import { LtiCampaignParticipationToken } from '../../../../../../src/prescription/campaign-participation/domain/models/LtiCampaignParticipationToken.ts';
import { InvalidInputDataError, ObjectValidationError } from '../../../../../../src/shared/domain/errors.js';

describe('Unit | Domain | Models | LtiCampaignParticipationToken', function () {
  describe('constructor', function () {
    it('validates clientId', function () {
      // given
      const args = {
        // missing clientId
        platformUserSub: 'moodle-user-sub',
        campaignId: 123,
      } as ConstructorParameters<typeof LtiCampaignParticipationToken>[0];

      // when
      const call = () => new LtiCampaignParticipationToken(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });

    it('validates platformUserSub', function () {
      // given
      const args = {
        clientId: 'Abcd1234',
        // missing platformUserSub
        campaignId: 123,
      } as ConstructorParameters<typeof LtiCampaignParticipationToken>[0];

      // when
      const call = () => new LtiCampaignParticipationToken(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });

    it('validates campaignId', function () {
      // given
      const args = {
        clientId: 'Abcd1234',
        platformUserSub: 'moodle-user-sub',
        // missing campaignId
      } as ConstructorParameters<typeof LtiCampaignParticipationToken>[0];

      // when
      const call = () => new LtiCampaignParticipationToken(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });
  });

  describe('encodedForSetCookieHeader', function () {
    it('returns an encoded token for a Set-Cookie header', function () {
      // given
      const token = new LtiCampaignParticipationToken({
        clientId: 'Abcd1234',
        platformUserSub: 'moodle-user-sub',
        campaignId: 123,
        resourceLink: { id: 'resourceId' },
        assignmentAndGradeService: { lineitems: 'https://example.net/some/endpoint' },
      });

      // when
      const value = token.encodedForSetCookieHeader;

      // then
      const parsed = parseSetCookie(value);
      expect(parsed).to.contain({
        name: 'ltiCampaignParticipation',
        secure: true,
        httpOnly: true,
        sameSite: 'strict',
        path: '/api/campaign-participations',
        maxAge: 600,
      });
      expect(parsed).to.have.property('value').that.is.a('string');

      const decodedToken = jsonwebtoken.verify(parsed.value!, config.authentication.secret!, { complete: true });
      expect(decodedToken.header).to.deep.equal({ alg: 'HS256', typ: 'JWT' });
      const { iat, exp, ...claims } = decodedToken.payload as JwtPayload;
      expect(claims).to.deep.equal({
        [LtiCampaignParticipationToken.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
        [LtiCampaignParticipationToken.CLAIMS.LTI_SUB]: 'moodle-user-sub',
        [LtiCampaignParticipationToken.CLAIMS.CAMPAIGN_ID]: 123,
        [LtiCampaignParticipationToken.CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
        [LtiCampaignParticipationToken.CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
      });
      expect(iat).to.be.a('number');
      expect(exp).to.be.a('number');
      expect(exp! - iat!).to.equal(ms(config.lti.campaignParticipationTokenLifespan) / 1000);
    });
  });

  describe('decodeFromRequest', function () {
    describe('when there is no Cookie header', function () {
      it('returns undefined', function () {
        // given
        const request = toHapiRequest({
          headers: {
            'x-other': 'foo',
          },
        });

        // when
        const token = LtiCampaignParticipationToken.decodeFromRequest(request);

        // then
        expect(token).to.equal(undefined);
      });
    });

    describe('when there is no ltiCampaignParticipation cookie', function () {
      it('returns undefined', function () {
        // given
        const request = toHapiRequest({
          headers: {
            cookie: stringifyCookie({
              otherCookie: 'foo',
            }),
            'x-other': 'foo',
          },
        });

        // when
        const token = LtiCampaignParticipationToken.decodeFromRequest(request);

        // then
        expect(token).to.equal(undefined);
      });
    });

    describe('when there is a ltiCampaignParticipation cookie', function () {
      it('decodes and verifies encoded token', function () {
        // given
        const encodedToken = jsonwebtoken.sign(
          {
            [LtiCampaignParticipationToken.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
            [LtiCampaignParticipationToken.CLAIMS.LTI_SUB]: 'moodle-user-sub',
            [LtiCampaignParticipationToken.CLAIMS.CAMPAIGN_ID]: '123',
            [LtiCampaignParticipationToken.CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
            [LtiCampaignParticipationToken.CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
          },
          config.authentication.secret!,
          { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'JWT' } as JwtHeader },
        );
        const request = toHapiRequest({
          headers: {
            cookie: stringifyCookie({
              ltiCampaignParticipation: encodedToken,
              otherCookie: 'foo',
            }),
            'x-other': 'foo',
          },
        });

        // when
        const token = LtiCampaignParticipationToken.decodeFromRequest(request);

        // then
        expect(token).to.deepEqualInstance(
          new LtiCampaignParticipationToken({
            clientId: 'Abcd1234',
            platformUserSub: 'moodle-user-sub',
            campaignId: 123,
            resourceLink: { id: 'resourceId' },
            assignmentAndGradeService: { lineitems: 'https://example.net/some/endpoint' },
          }),
        );
      });

      describe('when token is invalid', function () {
        it('throws an InvalidInputDataError', function () {
          // given
          const encodedToken = 'invalid';
          const request = toHapiRequest({
            headers: {
              cookie: stringifyCookie({
                ltiCampaignParticipation: encodedToken,
                otherCookie: 'foo',
              }),
              'x-other': 'foo',
            },
          });

          // when
          const call = () => LtiCampaignParticipationToken.decodeFromRequest(request);

          // then
          expect(call).to.throw(InvalidInputDataError);
        });
      });

      describe('when token type is not JWT', function () {
        it('throws an InvalidInputDataError', function () {
          // given
          const encodedToken = jsonwebtoken.sign(
            {
              [LtiCampaignParticipationToken.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
              [LtiCampaignParticipationToken.CLAIMS.LTI_SUB]: 'moodle-user-sub',
              [LtiCampaignParticipationToken.CLAIMS.CAMPAIGN_ID]: 123,
              [LtiCampaignParticipationToken.CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
              [LtiCampaignParticipationToken.CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
            },
            config.authentication.secret!,
            { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'at+jwt' } as JwtHeader },
          );
          const request = toHapiRequest({
            headers: {
              cookie: stringifyCookie({
                ltiCampaignParticipation: encodedToken,
                otherCookie: 'foo',
              }),
              'x-other': 'foo',
            },
          });

          // when
          const call = () => LtiCampaignParticipationToken.decodeFromRequest(request);

          // then
          expect(call).to.throw(InvalidInputDataError);
        });
      });

      describe('when token is expired', function () {
        it('throws an InvalidInputDataError', function () {
          // given
          const encodedToken = jsonwebtoken.sign(
            {
              [LtiCampaignParticipationToken.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
              [LtiCampaignParticipationToken.CLAIMS.LTI_SUB]: 'moodle-user-sub',
              [LtiCampaignParticipationToken.CLAIMS.CAMPAIGN_ID]: 123,
              [LtiCampaignParticipationToken.CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
              [LtiCampaignParticipationToken.CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
            },
            config.authentication.secret!,
            { expiresIn: -1, header: { typ: 'JWT' } as JwtHeader },
          );
          const request = toHapiRequest({
            headers: {
              cookie: stringifyCookie({
                ltiCampaignParticipation: encodedToken,
                otherCookie: 'foo',
              }),
              'x-other': 'foo',
            },
          });

          // when
          const call = () => LtiCampaignParticipationToken.decodeFromRequest(request);

          // then
          expect(call).to.throw(InvalidInputDataError);
        });
      });

      describe('when token is signed with another secret', function () {
        it('throws an InvalidInputDataError', function () {
          // given
          const encodedToken = jsonwebtoken.sign(
            {
              [LtiCampaignParticipationToken.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
              [LtiCampaignParticipationToken.CLAIMS.LTI_SUB]: 'moodle-user-sub',
              [LtiCampaignParticipationToken.CLAIMS.CAMPAIGN_ID]: 123,
              [LtiCampaignParticipationToken.CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
              [LtiCampaignParticipationToken.CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
            },
            'another-secret',
            { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'JWT' } as JwtHeader },
          );
          const request = toHapiRequest({
            headers: {
              cookie: stringifyCookie({
                ltiCampaignParticipation: encodedToken,
                otherCookie: 'foo',
              }),
              'x-other': 'foo',
            },
          });

          // when
          const call = () => LtiCampaignParticipationToken.decodeFromRequest(request);

          // then
          expect(call).to.throw(InvalidInputDataError);
        });
      });

      describe('when a claim is missing', function () {
        it('throws an ObjectValidationError', function () {
          // given
          const encodedToken = jsonwebtoken.sign(
            {
              [LtiCampaignParticipationToken.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
              // missing sub claim
              [LtiCampaignParticipationToken.CLAIMS.CAMPAIGN_ID]: 123,
              [LtiCampaignParticipationToken.CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
              [LtiCampaignParticipationToken.CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
            },
            config.authentication.secret!,
            { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'JWT' } as JwtHeader },
          );
          const request = toHapiRequest({
            headers: {
              cookie: stringifyCookie({
                ltiCampaignParticipation: encodedToken,
                otherCookie: 'foo',
              }),
              'x-other': 'foo',
            },
          });

          // when
          const call = () => LtiCampaignParticipationToken.decodeFromRequest(request);

          // then
          expect(call).to.throw(ObjectValidationError);
        });
      });
    });
  });

  describe('setCookieHeaderForClearing', function () {
    it('returns Set-Cookie header value for clearing cookie', function () {
      // when
      const value = LtiCampaignParticipationToken.setCookieHeaderForClearing();

      // then
      const parsed = parseSetCookie(value);
      expect(parsed).to.deep.equal({
        name: 'ltiCampaignParticipation',
        secure: true,
        httpOnly: true,
        sameSite: 'strict',
        path: '/api/campaign-participations',
        value: '',
        maxAge: -1,
      });
    });
  });
});

function toHapiRequest(value: object) {
  return value as unknown as Request;
}
