import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | authenticated/places', function (hooks) {
  setupTest(hooks);

  module('model', function () {
    test('fetch both places lots and statistics', async function (assert) {
      // given
      const route = this.owner.lookup('route:authenticated/places');
      const store = this.owner.lookup('service:store');

      const organizationId = Symbol('organization-id');
      const statistics = Symbol('statistics');
      const placesLots = Symbol('placesLots');

      route.currentUser = { organization: { id: organizationId } };
      route.currentUser.organizationPlaceStatistics = statistics;
      const query = sinon.stub(store, 'query');

      query
        .withArgs('organization-places-lot', {
          filter: { organizationId },
        })
        .resolves(placesLots);

      // when
      const result = await route.model();

      // then
      assert.deepEqual(result, { statistics, placesLots });
    });
  });

  module('beforeModel', function () {
    test('should not redirect to application when user can access places page', function (assert) {
      // given
      class CurrentUserStub extends Service {
        canAccessPlacesPage = true;
      }

      this.owner.register('service:current-user', CurrentUserStub);
      const route = this.owner.lookup('route:authenticated/places');
      sinon.stub(route.router, 'replaceWith');

      // when
      route.beforeModel();

      // then
      assert.ok(route.router.replaceWith.notCalled);
    });

    test('should redirect to application when user cannot access places page', function (assert) {
      // given
      class CurrentUserStub extends Service {
        canAccessPlacesPage = false;
      }

      this.owner.register('service:current-user', CurrentUserStub);
      const route = this.owner.lookup('route:authenticated/places');
      sinon.stub(route.router, 'replaceWith');

      // when
      route.beforeModel();

      // then
      assert.ok(route.router.replaceWith.calledOnceWith('application'));
    });
  });
});
