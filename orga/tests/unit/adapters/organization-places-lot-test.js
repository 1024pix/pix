import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | organization-places-lot', function (hooks) {
  setupTest(hooks);

  module('#query', function () {
    test('should request the organization places lots endpoint and strip organizationId from the query filter', async function (assert) {
      // given
      const adapter = this.owner.lookup('adapter:organization-places-lot');
      const ajaxStub = sinon.stub(adapter, 'ajax').resolves();
      const query = { filter: { organizationId: '4' } };

      // when
      await adapter.query(null, { modelName: 'organization-places-lot' }, query);

      // then
      const [url, method, options] = ajaxStub.firstCall.args;
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/organizations/4/places-lots`);
      assert.strictEqual(method, 'GET');
      assert.deepEqual(options, { data: { filter: {} } });
      assert.deepEqual(query, { filter: { organizationId: '4' } });
    });
  });
});
