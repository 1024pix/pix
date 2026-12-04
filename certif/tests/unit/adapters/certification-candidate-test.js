import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Adapters | certification-candidate', function (hooks) {
  setupTest(hooks);

  let adapter;
  const certificationCandidateId = 1;
  const sessionId = 2;

  hooks.beforeEach(function () {
    adapter = this.owner.lookup('adapter:certification-candidate');
    adapter.ajax = sinon.stub();
  });

  module('#urlForQuery', function () {
    test('should build url from sessionId', async function (assert) {
      // when
      const sessionId = 1;
      const query = { sessionId };
      const url = await adapter.urlForQuery(query);

      // then
      assert.true(url.endsWith(`/sessions/${sessionId}/certification-candidates`));
    });
  });

  module('#urlForCreateRecord', function () {
    test('should build create url from certification-candidate id', async function (assert) {
      // when
      const options = { adapterOptions: {} };
      const url = await adapter.urlForCreateRecord('certification-candidate', options);

      // then
      assert.true(url.endsWith('/certification-candidates'));
    });

    test('should build create url when registerToSession is true', async function (assert) {
      // when
      const options = { adapterOptions: { registerToSession: true, sessionId } };
      const url = await adapter.urlForCreateRecord('certification-candidate', options);

      // then
      assert.true(url.endsWith(`/sessions/${sessionId}/certification-candidates`));
    });
  });

  module('#urlForDeleteRecord', function () {
    test('should build delete url from certification-candidate id', async function (assert) {
      // when
      const options = { adapterOptions: {} };
      const url = await adapter.urlForDeleteRecord(certificationCandidateId, 'certification-candidate', options);

      // then
      assert.true(url.endsWith(`/certification-candidates/${certificationCandidateId}`));
    });

    test('should build delete url when sessionId passed in adapterOptions', async function (assert) {
      // when
      const options = { adapterOptions: { sessionId } };
      const url = await adapter.urlForDeleteRecord(certificationCandidateId, 'certification-candidate', options);

      // then
      assert.true(url.endsWith(`/sessions/${sessionId}/certification-candidates/${certificationCandidateId}`));
    });
  });

  module('#urlForQueryRecord', function () {
    test('should build url from sessionId and certification-candidate id', async function (assert) {
      // when
      const url = adapter.urlForQueryRecord({ id: certificationCandidateId, sessionId });

      // then
      assert.true(url.endsWith(`/sessions/${sessionId}/certification-candidates/${certificationCandidateId}`));
    });
  });

  module('#updateRecord', function (hooks) {
    let store;
    let candidate;
    const expectedUrl = `http://localhost:3000/api/sessions/${sessionId}/certification-candidates/${certificationCandidateId}`;

    hooks.beforeEach(function () {
      store = this.owner.lookup('service:store');
      adapter.ajax.resolves(null);

      store.push({
        data: {
          id: `${certificationCandidateId}`,
          type: 'certification-candidate',
          attributes: {
            firstName: 'Lara',
            lastName: 'Pafromage',
            birthdate: '1985-08-23',
            birthCountry: 'FRANCE',
            birthInseeCode: '59386',
            sex: 'F',
            billingMode: 'FREE',
            subscription: 'CORE',
            accessibilityAdjustmentNeeded: false,
            hasStartedTest: false,
            isLinked: false,
          },
        },
      });
      candidate = store.peekRecord('certification-candidate', certificationCandidateId);
    });

    module('when isCandidateEditionEnabled feature toggle is disabled (edit modal)', function () {
      test('should send a PATCH request including the accessibility adjustment on the session candidate url', async function (assert) {
        // given
        candidate.accessibilityAdjustmentNeeded = true;

        // when
        await candidate.save({ adapterOptions: { sessionId } });

        // then
        sinon.assert.calledOnce(adapter.ajax);
        const [url, method, { data }] = adapter.ajax.firstCall.args;
        assert.strictEqual(url, expectedUrl);
        assert.strictEqual(method, 'PATCH');
        assert.true(data.data.attributes['accessibility-adjustment-needed']);
      });
    });

    module('when isCandidateEditionEnabled feature toggle is enabled (edit page)', function () {
      test('should send a PATCH request with all the updated candidate attributes on the session candidate url', async function (assert) {
        // given
        candidate.setProperties({
          firstName: 'Laura',
          birthPostalCode: '59000',
          birthCity: 'Lille',
          birthInseeCode: null,
          sex: 'M',
          email: 'laura.pafromage@example.net',
          extraTimePercentage: 0.2,
          billingMode: 'PREPAID',
          prepaymentCode: 'CODE123',
          subscription: 'DROIT',
          accessibilityAdjustmentNeeded: true,
        });

        // when
        await candidate.save({ adapterOptions: { sessionId } });

        // then
        sinon.assert.calledOnce(adapter.ajax);
        const [url, method, { data }] = adapter.ajax.firstCall.args;
        assert.strictEqual(url, expectedUrl);
        assert.strictEqual(method, 'PATCH');
        assert.strictEqual(data.data.type, 'certification-candidates');
        assert.deepEqual(data.data.attributes, {
          'first-name': 'Laura',
          'last-name': 'Pafromage',
          birthdate: '1985-08-23',
          'birth-city': 'Lille',
          'birth-province-code': null,
          'birth-country': 'FRANCE',
          'birth-postal-code': '59000',
          'birth-insee-code': null,
          email: 'laura.pafromage@example.net',
          'result-recipient-email': null,
          'external-id': null,
          'extra-time-percentage': 0.2,
          'is-linked': false,
          'organization-learner-id': null,
          sex: 'M',
          'billing-mode': 'PREPAID',
          'prepayment-code': 'CODE123',
          'accessibility-adjustment-needed': true,
          subscription: 'DROIT',
        });
      });

      test('should not send has-started-test attribute', async function (assert) {
        // when
        await candidate.save({ adapterOptions: { sessionId } });

        // then
        const [, , { data }] = adapter.ajax.firstCall.args;
        assert.notOk('has-started-test' in data.data.attributes);
      });
    });
  });
});
