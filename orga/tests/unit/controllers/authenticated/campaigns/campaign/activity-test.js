import { encodeExtraFilters } from 'pix-orga/utils/extra-filter-serializer';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../../../helpers/setup-intl-rendering';

module('Unit | Controller | authenticated/campaigns/campaign/activity', function (hooks) {
  setupIntlRenderingTest(hooks);
  let controller;

  hooks.beforeEach(function () {
    controller = this.owner.lookup('controller:authenticated/campaigns/campaign/activity');
  });

  module('#goToParticipantPage', function () {
    test('it should call transitionTo with appropriate arguments for profiles collection', function (assert) {
      // given
      controller.router = { transitionTo: sinon.stub() };
      controller.model = { campaign: { id: 123, isTypeAssessment: false } };

      // when
      controller.goToParticipantPage({ lastCampaignParticipationId: 456 });

      // then
      assert.true(controller.router.transitionTo.calledWith('authenticated.campaigns.participant-profile', 123, 456));
    });

    test('it should call transitionTo with appropriate arguments for assessment', function (assert) {
      // given
      controller.router = { transitionTo: sinon.stub() };
      controller.model = { campaign: { id: 123, isTypeAssessment: true } };

      // when
      controller.goToParticipantPage({ lastCampaignParticipationId: 456 });

      // then
      assert.true(
        controller.router.transitionTo.calledWith('authenticated.campaigns.participant-assessment', 123, 456),
      );
    });
  });

  module('#resetFiltering', function (hooks) {
    hooks.beforeEach(function () {
      controller.model = { campaign: { isTypeAssessment: false } };
    });

    test('it reset all filters', function (assert) {
      // given
      controller.pageNumber = 5;
      controller.divisions = ['A2'];
      controller.status = 'SHARED';
      controller.groups = ['L3'];
      controller.search = 'Jean';
      controller.participantExternalId = 'Jean';
      controller.extraFilters = encodeExtraFilters({ COMMON_DIVISION: ['CM1'] });

      // when
      controller.resetFiltering();

      // then
      assert.strictEqual(controller.pageNumber, null);
      assert.deepEqual(controller.divisions, []);
      assert.strictEqual(controller.status, null);
      assert.deepEqual(controller.groups, []);
      assert.strictEqual(controller.search, null);
      assert.strictEqual(controller.participantExternalId, null);
      assert.deepEqual(controller.decodedExtraFilters, {});
    });
  });

  module('#triggerFiltering', function () {
    module('when the field is prefixed by extraFilters', function () {
      test('updates only the given extra filter', function (assert) {
        // given
        controller.pageNumber = 3;
        controller.extraFilters = encodeExtraFilters({ COMMON_DIVISION: ['CM1'], ville: 'Paris' });

        // when
        controller.triggerFiltering('extraFilters.COMMON_DIVISION', ['CM2']);

        // then
        assert.deepEqual(controller.decodedExtraFilters, { COMMON_DIVISION: ['CM2'], ville: 'Paris' });
        assert.strictEqual(controller.pageNumber, null);
      });

      test('clears the given extra filter', function (assert) {
        // given
        controller.extraFilters = encodeExtraFilters({ COMMON_DIVISION: ['CM1'], ville: 'Paris' });

        // when
        controller.triggerFiltering('extraFilters.ville', '');

        // then
        assert.deepEqual(controller.decodedExtraFilters, { COMMON_DIVISION: ['CM1'] });
      });
    });

    module('when the filters contain a valued field', function () {
      test('updates the value', async function (assert) {
        // given
        controller.someField = 'old-value';

        // when
        controller.triggerFiltering('someField', 'new-value');

        // then
        assert.strictEqual(controller.someField, 'new-value');
      });
    });

    module('when the filters contain an empty string', function () {
      test('clear the searched value', async function (assert) {
        // given
        controller.someField = 'old-value';

        // when
        controller.triggerFiltering('someField', '');

        // then
        assert.strictEqual(controller.someField, undefined);
      });
    });
  });

  module('#deleteCampaignParticipation', function (hooks) {
    hooks.beforeEach(function () {
      controller.model = { campaign: { isTypeAssessment: false, id: 7 } };
    });

    module('when the deleteCampaignParticipation works', function () {
      test('it should called destroyRecord', async function (assert) {
        // given
        const campaignParticipantActivity = {
          id: 89,
          lastCampaignParticipationId: 18,
          destroyRecord: sinon.stub(),
        };
        const campaignId = controller.model.campaign.id;
        controller.send = sinon.stub();
        // when
        await controller.deleteCampaignParticipation(campaignId, campaignParticipantActivity);

        //then
        assert.true(
          campaignParticipantActivity.destroyRecord.calledWith({
            adapterOptions: {
              campaignId,
              campaignParticipationId: campaignParticipantActivity.lastCampaignParticipationId,
            },
          }),
        );

        assert.true(controller.send.calledWith('refreshModel'));
      });
    });
  });
});
