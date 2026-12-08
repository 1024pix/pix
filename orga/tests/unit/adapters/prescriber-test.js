import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | prescriber', function (hooks) {
  setupTest(hooks);

  let adapter;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:prescriber');
    sinon.stub(adapter, 'ajax').resolves();
  });

  module('#urlForFindRecord', function () {
    test('should build the prescription prescribers url', function (assert) {
      // when
      const url = adapter.urlForFindRecord('2');

      // then
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/prescription/prescribers/2`);
    });
  });

  module('#updateRecord', function () {
    module('when acceptPixOrgaTermsOfService adapter option is provided', function () {
      test('should PATCH the terms of service acceptance endpoint without a body', async function (assert) {
        // given
        const snapshot = { id: '123', adapterOptions: { acceptPixOrgaTermsOfService: true } };

        // when
        await adapter.updateRecord(null, { modelName: 'prescriber' }, snapshot);

        // then
        const url = `${ENV.APP.API_HOST}/api/users/123/pix-orga-terms-of-service-acceptance`;
        assert.ok(adapter.ajax.calledWithExactly(url, 'PATCH'));
      });
    });
  });
});
