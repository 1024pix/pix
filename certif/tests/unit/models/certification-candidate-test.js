import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

import setupIntlForModels from '../../helpers/setup-intl';

module('Unit | Model | certification-candidate', function (hooks) {
  setupTest(hooks);
  setupIntlForModels(hooks);

  test('it creates a CertificationCandidate', function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const data = {
      firstName: 'Jean-Paul',
      lastName: 'Candidat',
      birthCity: 'Eu',
      birthCountry: 'France',
      resultRecipientEmail: 'suric@animal.fr',
      externalId: '12345',
      birthdate: '2000-12-25',
      extraTimePercentage: 10,
      birthInseeCode: 76255,
      birthPostalCode: 76260,
      sex: 1,
      accessibilityAdjustmentNeeded: true,
    };
    // when
    const model = store.createRecord('certification-candidate', data);
    // then
    assert.deepEqual(_pickModelData(data), _pickModelData(model));
  });

  module('#get genderLabel', () => {
    test('should display the correct label for man', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const data = {
        sex: 'M',
      };

      // when
      const { genderLabel } = store.createRecord('certification-candidate', data);

      // then
      assert.strictEqual(genderLabel, 'Homme');
    });

    test('should display the correct label for woman', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const data = {
        sex: 'F',
      };

      // when
      const { genderLabel } = store.createRecord('certification-candidate', data);

      // then
      assert.strictEqual(genderLabel, 'Femme');
    });

    test('should not display any label if there is no gender', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const data = {};

      // when
      const { genderLabel } = store.createRecord('certification-candidate', data);

      // then
      assert.strictEqual(genderLabel, '-');
    });
  });

  module('#get billingModeLabel', () => {
    test('should display the billing mode label', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const data = {
        billingMode: 'PREPAID',
      };
      // when
      const { billingModeLabel } = store.createRecord('certification-candidate', data);

      // then
      assert.strictEqual(billingModeLabel, 'Prépayée');
    });

    test('should not display any label if there is no billing mode', function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const data = {
        billingMode: null,
      };
      // when
      const { billingModeLabel } = store.createRecord('certification-candidate', data);

      // then
      assert.strictEqual(billingModeLabel, '-');
    });
  });

  module('#get accessibilityAdjustmentNeededLabel', function (hooks) {
    let store;

    hooks.beforeEach(function () {
      store = this.owner.lookup('service:store');
    });

    module('when adjusted certification is needed', function () {
      test('should display "Yes"', function (assert) {
        // when
        const { accessibilityAdjustmentNeededLabel } = store.createRecord('certification-candidate', {
          accessibilityAdjustmentNeeded: true,
        });

        // then
        assert.strictEqual(accessibilityAdjustmentNeededLabel, 'Oui');
      });
    });

    module('when adjusted certification is not needed', function () {
      test('should not display anything', function (assert) {
        // when
        const { accessibilityAdjustmentNeededLabel } = store.createRecord('certification-candidate', {
          accessibilityAdjustmentNeeded: false,
        });

        // then
        assert.strictEqual(accessibilityAdjustmentNeededLabel, '-');
      });
    });
  });

  function _pickModelData({
    firstName,
    lastName,
    birthCity,
    birthCountry,
    resultRecipientEmail,
    externalId,
    birthdate,
    extraTimePercentage,
    birthInseeCode,
    birthPostalCode,
    sex,
  }) {
    return {
      firstName,
      lastName,
      birthCity,
      birthCountry,
      resultRecipientEmail,
      externalId,
      birthdate,
      extraTimePercentage,
      birthInseeCode,
      birthPostalCode,
      sex,
    };
  }
});
