import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | application', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.route = this.owner.lookup('route:application');

    sinon.stub(this.route.locale, 'setBestLocale').resolves();
    sinon.stub(this.route.session, 'setup').resolves();
    sinon.stub(this.route.featureToggles, 'load').resolves();
    sinon.stub(this.route.currentUser, 'load').resolves();
  });

  module('beforeModel', function () {
    test('sets best locale', async function (assert) {
      // given
      const transition = { to: { queryParams: { lang: 'fr' } } };

      // when
      await this.route.beforeModel(transition);

      // then
      sinon.assert.calledOnceWithExactly(this.route.locale.setBestLocale, { queryParams: { lang: 'fr' } });
      assert.ok(true);
    });

    test('sets up the session', async function (assert) {
      // given // when
      await this.route.beforeModel();

      // then
      assert.ok(this.route.session.setup.called);
    });

    test('loads feature toggles', async function (assert) {
      // given // when
      await this.route.beforeModel();

      // then
      assert.ok(this.route.featureToggles.load.called);
    });

    test('loads current user', async function (assert) {
      // given // when
      await this.route.beforeModel();

      // then
      assert.ok(this.route.currentUser.load.called);
    });
  });
});

module('Unit | Route | application | when the route changes', function (hooks) {
  setupTest(hooks);

  let triggerRouteDidChange;

  hooks.beforeEach(function () {
    const listeners = [];
    class RouterStub extends Service {
      on(eventName, listener) {
        if (eventName === 'routeDidChange') listeners.push(listener);
      }
    }
    this.owner.unregister('service:router');
    this.owner.register('service:router', RouterStub);
    sinon.stub(window, 'scrollTo');

    this.owner.lookup('route:application');
    triggerRouteDidChange = (transition) => listeners.forEach((listener) => listener(transition));
  });

  test('scrolls to top', function (assert) {
    // when
    triggerRouteDidChange();

    // then
    sinon.assert.calledOnceWithExactly(window.scrollTo, 0, 0);
    assert.ok(true);
  });
});
