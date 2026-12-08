import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | combined-course-participation-detail', function (hooks) {
  setupTest(hooks);

  let adapter;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:combined-course-participation-detail');
    sinon.stub(adapter, 'ajax').resolves();
  });

  module('#queryRecord', () => {
    test('should request the participation detail endpoint and strip the ids from the query', async function (assert) {
      // given
      const query = { combinedCourseId: '123', participationId: '456' };

      // when
      await adapter.queryRecord(null, { modelName: 'combined-course-participation-detail' }, query);

      // then
      const [url, method, options] = adapter.ajax.firstCall.args;
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/combined-courses/123/participations/456`);
      assert.strictEqual(method, 'GET');
      assert.deepEqual(options, { data: {} });
      assert.deepEqual(query, { combinedCourseId: '123', participationId: '456' });
    });
  });
});
