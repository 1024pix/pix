import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import ENV from 'pix-certif/config/environment';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapter | session', function (hooks) {
  setupTest(hooks);

  let adapter;
  let store;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:session');
    store = this.owner.lookup('service:store');
  });

  module('#urlForFindRecord', function () {
    test('should build the session for certification center url', function (assert) {
      // when
      const url = adapter.urlForFindRecord('123');

      // then
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/sessions/123/for-certification-center`);
    });
  });

  module('#urlForUpdateRecord', function () {
    test('should build the session for certification center url', function (assert) {
      // when
      const url = adapter.urlForUpdateRecord('123');

      // then
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/sessions/123/for-certification-center`);
    });
  });

  module('#urlForCreateRecord', function () {
    test('should build the url from the current certification center id', function (assert) {
      // given
      const currentAllowedCertificationCenterAccess = store.createRecord('allowed-certification-center-access', {
        id: '456',
      });
      class CurrentUserStub extends Service {
        currentAllowedCertificationCenterAccess = currentAllowedCertificationCenterAccess;
      }
      this.owner.register('service:current-user', CurrentUserStub);
      const adapter = this.owner.lookup('adapter:session');

      // when
      const url = adapter.urlForCreateRecord();

      // then
      assert.strictEqual(url, `${ENV.APP.API_HOST}/api/certification-centers/456/sessions`);
    });
  });

  module('#updateRecord', function () {
    module('when studentListToAdd adapter option is passed', function () {
      test('should enrol the students to the session', async function (assert) {
        // given
        sinon.stub(adapter, 'ajax').resolves();
        const studentListToAdd = [
          { id: '1', firstName: 'Doe' },
          { id: '2', firstName: 'Dupont' },
        ];

        // when
        await adapter.updateRecord(
          store,
          { modelName: 'session' },
          { id: '123', adapterOptions: { studentListToAdd } },
        );

        // then
        sinon.assert.calledWith(adapter.ajax, `${ENV.APP.API_HOST}/api/sessions/123/enrol-students-to-session`, 'PUT', {
          data: { data: { attributes: { 'organization-learner-ids': ['1', '2'] } } },
        });
        assert.ok(adapter);
      });
    });
  });
});
