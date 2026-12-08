import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | combined-course-participation', function (hooks) {
  setupTest(hooks);

  let adapter;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:combined-course-participation');
    sinon.stub(adapter, 'ajax').resolves();
  });

  module('#query', () => {
    test('should request the combined course participations endpoint and strip combinedCourseId from the query', async function (assert) {
      // given
      const query = { combinedCourseId: '123', page: { number: 1, size: 10 } };

      // when
      await adapter.query(null, { modelName: 'combined-course-participation' }, query);

      // then
      const [url, method, options] = adapter.ajax.firstCall.args;
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/combined-courses/123/participations`);
      assert.strictEqual(method, 'GET');
      assert.deepEqual(options, { data: { page: { number: 1, size: 10 } } });
      assert.deepEqual(query, { combinedCourseId: '123', page: { number: 1, size: 10 } });
    });
  });
});
