import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | application', function (hooks) {
  setupTest(hooks);

  test('it exists', function (assert) {
    const route = this.owner.lookup('route:application');
    assert.ok(route);
  });

  module('when the route changes', function (hooks) {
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

  module('#beforeModel', function () {
    module('when the application fails to start', function () {
      test('it loads translations then rethrows the error to display the error page', async function (assert) {
        // given
        const apiError = new Error('API unreachable');
        const route = this.owner.lookup('route:application');
        sinon.stub(route.featureToggles, 'load').rejects(apiError);
        sinon.stub(route.locale, 'setBestLocale').resolves();
        const transition = { to: { queryParams: { lang: 'en' } } };

        // when / then
        await assert.rejects(route.beforeModel(transition), apiError);
        assert.ok(route.locale.setBestLocale.calledOnceWithExactly({ queryParams: { lang: 'en' } }));
      });

      test('it does not set up the session when feature toggles fail to load', async function (assert) {
        // given
        const apiError = new Error('API unreachable');
        const route = this.owner.lookup('route:application');
        sinon.stub(route.featureToggles, 'load').rejects(apiError);
        sinon.stub(route.locale, 'setBestLocale').resolves();
        sinon.stub(route.session, 'setup').resolves();

        // when / then
        await assert.rejects(route.beforeModel({ to: { queryParams: {} } }), apiError);
        assert.ok(route.session.setup.notCalled);
      });

      test('it loads translations only once when the current user fails to load', async function (assert) {
        // given
        const apiError = new Error('API unreachable');
        const route = this.owner.lookup('route:application');
        sinon.stub(route.featureToggles, 'load').resolves();
        sinon.stub(route.locale, 'setBestLocale').resolves();
        sinon.stub(route.session, 'setup').resolves();
        sinon.stub(route.currentUser, 'load').rejects(apiError);

        // when / then
        await assert.rejects(route.beforeModel({ to: { queryParams: {} } }), apiError);
        assert.ok(route.locale.setBestLocale.calledOnce);
      });
    });
  });
});
