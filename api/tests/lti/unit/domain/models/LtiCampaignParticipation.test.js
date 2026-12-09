import { expect } from 'chai';
import { parseSetCookie } from 'cookie';
import jsonwebtoken from 'jsonwebtoken';
import ms from 'ms';

import { config } from '../../../../../config/config.js';
import { LTI_CLAIMS } from '../../../../../src/lti/domain/constants.js';
import { LtiCampaignParticipation } from '../../../../../src/lti/domain/models/LtiCampaignParticipation.js';
import { InvalidInputDataError, ObjectValidationError } from '../../../../../src/shared/domain/errors.js';

describe('Unit | LTI | Domain | Model | LtiCampaignParticipation', function () {
  describe('constructor', function () {
    it('validates clientId', function () {
      // given
      const args = {
        // missing clientId
        platformUserSub: 'moodle-user-sub',
        campaignId: 123,
      };

      // when
      const call = () => new LtiCampaignParticipation(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });

    it('validates platformUserSub', function () {
      // given
      const args = {
        clientId: 'Abcd1234',
        // missing platformUserSub
        campaignId: 123,
      };

      // when
      const call = () => new LtiCampaignParticipation(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });

    it('validates campaignId', function () {
      // given
      const args = {
        clientId: 'Abcd1234',
        platformUserSub: 'moodle-user-sub',
        // missing campaignId
      };

      // when
      const call = () => new LtiCampaignParticipation(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });
  });

  describe('encodedForSetCookieHeader', function () {
    it('returns an encoded token for a Set-Cookie header', function () {
      // given
      const token = new LtiCampaignParticipation({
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

      const decodedToken = jsonwebtoken.verify(parsed.value, config.authentication.secret, { complete: true });
      expect(decodedToken.header).to.deep.equal({ alg: 'HS256', typ: 'JWT' });
      expect(decodedToken.payload).to.deep.contain({
        [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
        [LtiCampaignParticipation.CLAIMS.LTI_SUB]: 'moodle-user-sub',
        [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
        [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
        [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
      });
      expect(decodedToken.payload).to.have.property('iat').which.is.a('number');
      expect(decodedToken.payload).to.have.property('exp').which.is.a('number');
    });
  });

  describe('encoded', function () {
    it('returns an encoded token typed as LTI user token', function () {
      // given
      const token = new LtiCampaignParticipation({
        clientId: 'Abcd1234',
        platformUserSub: 'moodle-user-sub',
        campaignId: 123,
        resourceLink: { id: 'resourceId' },
        assignmentAndGradeService: { lineitems: 'https://example.net/some/endpoint' },
      });

      // when
      const encodedToken = token.encoded;

      // then
      const decodedToken = jsonwebtoken.verify(encodedToken, config.authentication.secret, { complete: true });
      expect(decodedToken.header).to.deep.equal({ alg: 'HS256', typ: 'JWT' });

      const { iat, exp, ...claims } = decodedToken.payload;
      expect(claims).to.deep.equal({
        [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
        [LtiCampaignParticipation.CLAIMS.LTI_SUB]: 'moodle-user-sub',
        [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
        [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
        [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
      });
      expect(iat).to.be.a('number');
      expect(exp - iat).to.equal(ms(config.lti.campaignParticipationTokenLifespan) / 1000);
    });
  });

  describe('decode', function () {
    it('decodes and verifies encoded token', function () {
      // given
      const encodedToken = jsonwebtoken.sign(
        {
          [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
          [LtiCampaignParticipation.CLAIMS.LTI_SUB]: 'moodle-user-sub',
          [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
          [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
          [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
        },
        config.authentication.secret,
        { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'JWT' } },
      );

      // when
      const token = LtiCampaignParticipation.decode(encodedToken);

      // then
      expect(token).to.deepEqualInstance(
        new LtiCampaignParticipation({
          clientId: 'Abcd1234',
          platformUserSub: 'moodle-user-sub',
          campaignId: 123,
          resourceLink: { id: 'resourceId' },
          assignmentAndGradeService: { lineitems: 'https://example.net/some/endpoint' },
        }),
      );
    });

    it('decodes a token produced by encoded', function () {
      // given
      const token = new LtiCampaignParticipation({
        clientId: 'Abcd1234',
        platformUserSub: 'moodle-user-sub',
        campaignId: 123,
        resourceLink: { id: 'resourceId' },
        assignmentAndGradeService: { lineitems: 'https://example.net/some/endpoint' },
      });

      // when
      const decodedToken = LtiCampaignParticipation.decode(token.encoded);

      // then
      expect(decodedToken).to.deepEqualInstance(token);
    });

    describe('when token is invalid', function () {
      it('throws an InvalidInputDataError', function () {
        // given
        const encodedToken = 'invalid';

        // when
        const call = () => LtiCampaignParticipation.decode(encodedToken);

        // then
        expect(call).to.throw(InvalidInputDataError);
      });
    });

    describe('when token type is not JWT', function () {
      it('throws an InvalidInputDataError', function () {
        // given
        const encodedToken = jsonwebtoken.sign(
          {
            [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
            [LtiCampaignParticipation.CLAIMS.LTI_SUB]: 'moodle-user-sub',
            [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
            [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
            [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
          },
          config.authentication.secret,
          { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'at+jwt' } },
        );

        // when
        const call = () => LtiCampaignParticipation.decode(encodedToken);

        // then
        expect(call).to.throw(InvalidInputDataError);
      });
    });

    describe('when token is expired', function () {
      it('throws an InvalidInputDataError', function () {
        // given
        const encodedToken = jsonwebtoken.sign(
          {
            [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
            [LtiCampaignParticipation.CLAIMS.LTI_SUB]: 'moodle-user-sub',
            [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
            [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
            [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
          },
          config.authentication.secret,
          { expiresIn: -1, header: { typ: 'JWT' } },
        );

        // when
        const call = () => LtiCampaignParticipation.decode(encodedToken);

        // then
        expect(call).to.throw(InvalidInputDataError);
      });
    });

    describe('when token is signed with another secret', function () {
      it('throws an InvalidInputDataError', function () {
        // given
        const encodedToken = jsonwebtoken.sign(
          {
            [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
            [LtiCampaignParticipation.CLAIMS.LTI_SUB]: 'moodle-user-sub',
            [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
            [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
            [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
          },
          'another-secret',
          { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'JWT' } },
        );

        // when
        const call = () => LtiCampaignParticipation.decode(encodedToken);

        // then
        expect(call).to.throw(InvalidInputDataError);
      });
    });

    describe('when a claim is missing', function () {
      it('throws an ObjectValidationError', function () {
        // given
        const encodedToken = jsonwebtoken.sign(
          {
            [LtiCampaignParticipation.CLAIMS.LTI_CLIENT_ID]: 'Abcd1234',
            // missing sub claim
            [LtiCampaignParticipation.CLAIMS.CAMPAIGN_ID]: 123,
            [LTI_CLAIMS.CORE_RESOURCELINK]: { id: 'resourceId' },
            [LTI_CLAIMS.AGS_ENDPOINT]: { lineitems: 'https://example.net/some/endpoint' },
          },
          config.authentication.secret,
          { expiresIn: config.lti.campaignParticipationTokenLifespan, header: { typ: 'JWT' } },
        );

        // when
        const call = () => LtiCampaignParticipation.decode(encodedToken);

        // then
        expect(call).to.throw(ObjectValidationError);
      });
    });
  });

  describe('setCookieHeaderForClearing', function () {
    it('returns Set-Cookie header value for clearing cookie', function () {
      // when
      const value = LtiCampaignParticipation.setCookieHeaderForClearing();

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
