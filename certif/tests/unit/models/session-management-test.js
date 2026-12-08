import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Unit | Model | sessionManagement', function (hooks) {
  setupTest(hooks);

  module('#uncompletedCertificationReports', function () {
    test('it should return the uncomplete certification reports', function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const model = _createTwoCompleteAndOneUncompleteCertificationReports(store);

      // when/then
      assert.strictEqual(model.uncompletedCertificationReports.length, 1);
      assert.notPropEqual(model.uncompletedCertificationReports[0].id, 1);
    });
  });

  module('#completedCertificationReports', function () {
    test('it should return the complete certification reports', function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const model = _createTwoCompleteAndOneUncompleteCertificationReports(store);

      // when/then
      assert.strictEqual(model.completedCertificationReports.length, 2);
      assert.notPropEqual(model.completedCertificationReports[0].id, 2);
      assert.notPropEqual(model.completedCertificationReports[1].id, 3);
    });
  });
});

function _createTwoCompleteAndOneUncompleteCertificationReports(store) {
  return store.createRecord('session-management', {
    id: '1',
    certificationReports: [
      store.createRecord('certification-report', { id: '1', isCompleted: false }),
      store.createRecord('certification-report', { id: '2', isCompleted: true }),
      store.createRecord('certification-report', { id: '3', isCompleted: true }),
    ],
  });
}
