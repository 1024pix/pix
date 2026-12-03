import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | combined-course-explore-ia-participations', function (hooks) {
  setupTest(hooks);

  let adapter;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:combined-course-explore-ia-participation');
    adapter.ajax = sinon.stub().resolves();
  });

  module('#urlForQuery', function () {
    test('should query combined-course-explore-ia-participations', async function (assert) {
      // given / when
      const url = await adapter.urlForQuery();

      // then
      assert.true(url.endsWith('/combined-course-participations'));
    });
  });
});
