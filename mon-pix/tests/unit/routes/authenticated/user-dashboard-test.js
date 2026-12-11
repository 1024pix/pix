import EmberObject from '@ember/object';
import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | User-Dashboard', function (hooks) {
  setupTest(hooks);

  module('#model', function () {
    test('should returns the model that contains campaignParticipationOverviews, scorecards and combinedCourseParticipationsForExploreIA', async function (assert) {
      // given
      const scorecards = [EmberObject.create({ id: '3' }), EmberObject.create({ id: '8' })];
      const profile = EmberObject.create({ scorecards });
      const belongsToReloadStub = sinon.stub().returns(profile);
      const belongsToStub = sinon.stub().returns({ reload: belongsToReloadStub });

      const currentUserStub = Service.create({
        user: {
          id: '1',
          belongsTo: belongsToStub,
        },
      });
      const campaignParticipationOverviews = [Symbol('campaignParticipationOverview')];
      const combinedCourseParticipationsForExploreIA = Symbol('exploreIAParticipation');

      const store = this.owner.lookup('service:store');
      sinon.stub(store, 'query');

      store.query
        .withArgs('campaign-participation-overview', {
          userId: '1',
          'filter[states]': ['ONGOING'],
        })
        .returns(campaignParticipationOverviews);

      sinon.stub(store, 'queryRecord');
      store.queryRecord
        .withArgs('explore-ia-combined-course-participation-overview', {})
        .returns(combinedCourseParticipationsForExploreIA);

      const route = this.owner.lookup('route:authenticated.user-dashboard');
      route.set('currentUser', currentUserStub);
      route.set('store', store);

      // when
      const model = await route.model();

      // then
      assert.deepEqual(model.campaignParticipationOverviews, campaignParticipationOverviews);
      assert.deepEqual(model.combinedCourseParticipationsForExploreIA, combinedCourseParticipationsForExploreIA);
      assert.deepEqual(model.scorecards, scorecards);
    });
  });
});
