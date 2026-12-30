import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | application', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.route = this.owner.lookup('route:application');

    sinon.stub(this.route.session, 'setup').resolves();
    sinon.stub(this.route.featureToggles, 'load').resolves();
    sinon.stub(this.route.oidcIdentityProviders, 'load').resolves();
    sinon.stub(this.route.locale, 'setBestLocale').resolves();
    sinon.stub(this.route.dayjsLocaleLoader, 'load').resolves();
  });
  module('model', function () {
    test('does not fetch sco organization banner', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      sinon.stub(store, 'findRecord').resolves({ banners: [] });

      // when
      await this.route.model();

      // then
      sinon.assert.neverCalledWith(store.findRecord, 'announcement', sinon.match.any);
      assert.ok(true);
    });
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
      // when
      await this.route.beforeModel();

      // then
      assert.ok(this.route.session.setup.called);
    });

    test('loads feature toggles', async function (assert) {
      // when
      await this.route.beforeModel();

      // then
      assert.ok(this.route.featureToggles.load.called);
    });

    test('loads identity providers', async function (assert) {
      // when
      await this.route.beforeModel();

      // then
      assert.ok(this.route.oidcIdentityProviders.load.called);
    });

    test('loads dayjs locale', async function (assert) {
      // given

      sinon.stub(this.route.locale, 'currentLanguage').value('fr');
      const transition = { to: { queryParams: { lang: 'fr' } } };

      // when
      await this.route.beforeModel(transition);

      // then
      assert.ok(this.route.dayjsLocaleLoader.load.calledOnceWithExactly('fr'));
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
    class PixMetricsStub extends Service {
      trackPage = sinon.stub();
    }
    this.owner.register('service:pix-metrics', PixMetricsStub);
    sinon.stub(window, 'scrollTo');

    this.owner.lookup('route:application');
    triggerRouteDidChange = (transition) => listeners.forEach((listener) => listener(transition));
  });

  test('scrolls to top when the page is different', function (assert) {
    // when
    triggerRouteDidChange({
      from: { name: 'a.first', parent: { name: 'a' } },
      to: { name: 'b.second', parent: { name: 'b' } },
    });

    // then
    sinon.assert.calledOnceWithExactly(window.scrollTo, 0, 0);
    assert.ok(true);
  });

  test('does not scroll when the page is the same', function (assert) {
    // when
    triggerRouteDidChange({
      from: { name: 'a.first', parent: { name: 'a' } },
      to: { name: 'a.first', parent: { name: 'b' } },
    });

    // then
    sinon.assert.notCalled(window.scrollTo);
    assert.ok(true);
  });

  test('does not scroll on first page load', function (assert) {
    // when
    triggerRouteDidChange({ to: { name: 'a.first' } });

    // then
    sinon.assert.notCalled(window.scrollTo);
    assert.ok(true);
  });
});
