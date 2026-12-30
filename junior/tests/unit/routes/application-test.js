import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | application', function (hooks) {
  setupTest(hooks);

  module('when the route changes', function (hooks) {
    let triggerRouteDidChange, speechSynthesisStub;

    hooks.beforeEach(function () {
      const listeners = [];
      class RouterStub extends Service {
        on(eventName, listener) {
          if (eventName === 'routeDidChange') listeners.push(listener);
        }
      }
      this.owner.unregister('service:router');
      this.owner.register('service:router', RouterStub);
      speechSynthesisStub = { speaking: false, cancel: sinon.stub() };
      sinon.stub(window, 'speechSynthesis').value(speechSynthesisStub);
      sinon.stub(window, 'scrollTo');

      this.owner.lookup('route:application');
      triggerRouteDidChange = (transition) => listeners.forEach((listener) => listener(transition));
    });

    test('scrolls to top without cancelling speech when nothing is being read', function (assert) {
      // when
      triggerRouteDidChange();

      // then
      sinon.assert.calledOnceWithExactly(window.scrollTo, 0, 0);
      sinon.assert.notCalled(speechSynthesisStub.cancel);
      assert.ok(true);
    });

    test('cancels the speech being read', function (assert) {
      // when
      speechSynthesisStub.speaking = true;
      triggerRouteDidChange();

      // then
      sinon.assert.calledOnce(speechSynthesisStub.cancel);
      assert.ok(true);
    });
  });
});
