import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | authenticated/not-found', function (hooks) {
  setupTest(hooks);

  module('#beforeModel', function () {
    test('it redirects to the organizations list', function (assert) {
      // given
      const route = this.owner.lookup('route:authenticated/not-found');
      sinon.stub(route.router, 'replaceWith');

      // when
      route.beforeModel();

      // then
      assert.ok(route.router.replaceWith.calledOnceWithExactly('authenticated.organizations.list'));
    });
  });
});
