import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | organization-place-statistic', function (hooks) {
  setupTest(hooks);

  module('#queryRecord', function () {
    test('should request the organization place statistics endpoint and strip organizationId from the query', async function (assert) {
      // given
      const adapter = this.owner.lookup('adapter:organization-place-statistic');
      const ajaxStub = sinon.stub(adapter, 'ajax').resolves();
      const query = { organizationId: '777' };

      // when
      await adapter.queryRecord(null, { modelName: 'organization-place-statistic' }, query);

      // then
      const [url, method, options] = ajaxStub.firstCall.args;
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/organizations/777/place-statistics`);
      assert.strictEqual(method, 'GET');
      assert.deepEqual(options, { data: {} });
      assert.deepEqual(query, { organizationId: '777' });
    });
  });
});
