import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | authenticated/credits', function (hooks) {
  setupTest(hooks);

  module('beforeModel', function () {
    test('should not redirect to application when user can access credits page', function (assert) {
      // given
      class CurrentUserStub extends Service {
        canAccessCreditsPage = true;
      }

      this.owner.register('service:current-user', CurrentUserStub);
      const route = this.owner.lookup('route:authenticated/credits');
      sinon.stub(route.router, 'replaceWith');

      // when
      route.beforeModel();

      // then
      assert.ok(route.router.replaceWith.notCalled);
    });

    test('should redirect to application when user cannot access credits page', function (assert) {
      // given
      class CurrentUserStub extends Service {
        canAccessCreditsPage = false;
      }

      this.owner.register('service:current-user', CurrentUserStub);
      const route = this.owner.lookup('route:authenticated/credits');
      sinon.stub(route.router, 'replaceWith');

      // when
      route.beforeModel();

      // then
      assert.ok(route.router.replaceWith.calledOnceWith('application'));
    });
  });

  module('model', function () {
    test('should load the credits lots and the places lots of the current organization', async function (assert) {
      // given
      class CurrentUserStub extends Service {
        organization = { id: '12' };
      }
      this.owner.register('service:current-user', CurrentUserStub);
      const route = this.owner.lookup('route:authenticated/credits');
      const creditsLots = Symbol('credits-lots');
      const placesLots = Symbol('places-lots');
      const queryStub = sinon.stub(route.store, 'query');
      queryStub.withArgs('organization-credits-lot', { filter: { organizationId: '12' } }).resolves(creditsLots);
      queryStub.withArgs('organization-places-lot', { filter: { organizationId: '12' } }).resolves(placesLots);

      // when
      const model = await route.model();

      // then
      assert.deepEqual(model, { creditsLots, placesLots });
    });
  });
});
