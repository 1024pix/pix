import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | organization-credits-lot', function (hooks) {
  setupTest(hooks);

  module('#query', function () {
    test('should request the organization credits lots endpoint', async function (assert) {
      // given
      const adapter = this.owner.lookup('adapter:organization-credits-lot');
      const ajaxStub = sinon.stub(adapter, 'ajax').resolves();
      const query = { filter: { organizationId: '4' } };

      // when
      await adapter.query(null, { modelName: 'organization-credits-lot' }, query);

      // then
      assert.ok(ajaxStub.calledOnceWithExactly(`${ENV.APP.API_HOST}/api/organizations/4/credits-lots`, 'GET'));
    });
  });
});
