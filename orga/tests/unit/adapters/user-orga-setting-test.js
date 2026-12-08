import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | user-orga-setting', function (hooks) {
  setupTest(hooks);

  module('#updateRecord', function () {
    test('should PUT the serialized settings to the user settings endpoint', async function (assert) {
      // given
      const adapter = this.owner.lookup('adapter:user-orga-setting');
      sinon.stub(adapter, 'ajax').resolves();
      const data = { data: { type: 'user-orga-settings' } };
      const snapshot = { id: '5', adapterOptions: { userId: '1' }, serialize: () => data };

      // when
      await adapter.updateRecord(null, { modelName: 'user-orga-setting' }, snapshot);

      // then
      const url = `${ENV.APP.API_HOST}/api/user-orga-settings/1`;
      assert.ok(adapter.ajax.calledWithExactly(url, 'PUT', { data }));
    });
  });
});
