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
});
