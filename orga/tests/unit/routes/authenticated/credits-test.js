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
});
