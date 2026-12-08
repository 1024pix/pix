import { setupTest } from 'ember-qunit';
import ENV from 'pix-orga/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapter | membership', function (hooks) {
  setupTest(hooks);

  let adapter;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:membership');
    sinon.stub(adapter, 'ajax').resolves();
  });

  module('#query', () => {
    test('should request the organization memberships endpoint and strip organizationId from the query filter', async function (assert) {
      // given
      const query = { filter: { organizationId: '1', fullName: 'Jean' }, page: { number: 2 } };

      // when
      await adapter.query(null, { modelName: 'membership' }, query);

      // then
      const [url, method, options] = adapter.ajax.firstCall.args;
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/organizations/1/memberships`);
      assert.strictEqual(method, 'GET');
      assert.deepEqual(options, { data: { filter: { fullName: 'Jean' }, page: { number: 2 } } });
      assert.deepEqual(query, { filter: { organizationId: '1', fullName: 'Jean' }, page: { number: 2 } });
    });
  });

  module('#updateRecord', function () {
    module('when disable adapter option is provided', function () {
      test('should POST the serialized membership to /memberships/{id}/disable', async function (assert) {
        // given
        const data = {};
        const snapshot = { id: '1', adapterOptions: { disable: true }, serialize: sinon.stub().returns(data) };

        // when
        await adapter.updateRecord({}, { modelName: 'membership' }, snapshot);

        // then
        assert.ok(adapter.ajax.calledWithExactly(`${ENV.APP.API_HOST}/api/memberships/1/disable`, 'POST', { data }));
      });
    });

    module('when updateLastAccessedAt adapter option is provided', function () {
      test('should POST to /memberships/{id}/access', async function (assert) {
        // given
        const snapshot = { id: '1', adapterOptions: { updateLastAccessedAt: true } };

        // when
        await adapter.updateRecord({}, { modelName: 'membership' }, snapshot);

        // then
        assert.ok(adapter.ajax.calledWithExactly(`${ENV.APP.API_HOST}/api/memberships/1/access`, 'POST'));
      });
    });
  });
});
