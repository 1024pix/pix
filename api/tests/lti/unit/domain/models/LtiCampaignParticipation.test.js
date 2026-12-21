import { expect } from 'chai';

import { LtiCampaignParticipation } from '../../../../../src/lti/domain/models/LtiCampaignParticipation.js';
import { ObjectValidationError } from '../../../../../src/shared/domain/errors.js';

describe('Unit | LTI | Domain | Model | LtiCampaignParticipation', function () {
  describe('constructor', function () {
    it('validates clientId', function () {
      // given
      const args = {
        // missing clientId
        platformUserSub: 'moodle-user-sub',
        campaignParticipationId: 123,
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
        campaignParticipationId: 123,
      };

      // when
      const call = () => new LtiCampaignParticipation(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });

    it('validates campaignParticipationId', function () {
      // given
      const args = {
        clientId: 'Abcd1234',
        platformUserSub: 'moodle-user-sub',
        // missing campaignParticipationId
      };

      // when
      const call = () => new LtiCampaignParticipation(args);

      // then
      expect(call).to.throw(ObjectValidationError);
    });
  });
});
