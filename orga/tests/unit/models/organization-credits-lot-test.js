import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Unit | Model | organization-credits-lot', function (hooks) {
  setupTest(hooks);

  test('it should return the right data in the OrganizationCreditsLot model', function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const activationDate = new Date('2027-01-01');
    const expirationDate = new Date('2027-12-31');

    // when
    const model = store.createRecord('organization-credits-lot', {
      count: 55,
      consumedCount: 5,
      availableCount: 50,
      activationDate,
      expirationDate,
      reference: 'ABC123',
      status: 'ACTIVE',
    });

    // then
    assert.strictEqual(model.count, 55);
    assert.strictEqual(model.consumedCount, 5);
    assert.strictEqual(model.availableCount, 50);
    assert.strictEqual(model.activationDate, activationDate);
    assert.strictEqual(model.expirationDate, expirationDate);
    assert.strictEqual(model.reference, 'ABC123');
    assert.strictEqual(model.status, 'ACTIVE');
  });
});
