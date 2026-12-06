import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Unit | Controller | user-account | connection-methods', function (hooks) {
  setupTest(hooks);

  module('#enableEmailEditionMode', function () {
    test('should show email edition form', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
      controller.set('isEmailEditionMode', false);

      // when
      await controller.enableEmailEditionMode();

      // then
      assert.true(controller.isEmailEditionMode);
    });
  });

  module('#disableEmailEditionMode', function () {
    test('should hide email edition form when cancelling process', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
      controller.set('isEmailEditionMode', true);

      // when
      await controller.disableEmailEditionMode();

      // then
      assert.false(controller.isEmailEditionMode);
    });
  });

  module('#displayEmailUpdateMessage', function () {
    test('should display email update message', function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
      controller.set('showEmailUpdatedMessage', false);

      // when
      controller.displayEmailUpdateMessage();

      // then
      assert.true(controller.showEmailUpdatedMessage);
    });
  });

  module('#enablePasswordEditionMode', function () {
    test('should show password edition form', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
      controller.set('isPasswordEditionMode', false);

      // when
      await controller.enablePasswordEditionMode();

      // then
      assert.true(controller.isPasswordEditionMode);
    });
  });

  module('#disablePasswordEditionMode', function () {
    test('should hide password edition form when cancelling process', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
      controller.set('isPasswordEditionMode', true);

      // when
      await controller.disablePasswordEditionMode();

      // then
      assert.false(controller.isPasswordEditionMode);
    });
  });

  module('#displayPasswordUpdatedMessage', function () {
    test('should display password update message', function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
      controller.set('showPasswordUpdatedMessage', false);

      // when
      controller.displayPasswordUpdatedMessage();

      // then
      assert.true(controller.showPasswordUpdatedMessage);
    });
  });

  module('#canAddEmailConnectionMethod', function () {
    module('when canAddEmailConnectionMethod is true', function () {
      test('returns true', function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
        const model = {
          user: {},
          accountInfo: { canAddEmailConnectionMethod: true },
        };
        controller.set('model', model);

        // when
        const result = controller.canAddEmailConnectionMethod;

        // then
        assert.true(result);
      });
    });

    module('when canAddEmailConnectionMethod is false', function () {
      test('returns false', function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/user-account/connection-methods');
        const model = {
          user: {},
          accountInfo: { canAddEmailConnectionMethod: false },
        };
        controller.set('model', model);

        // when
        const result = controller.canAddEmailConnectionMethod;

        // then
        assert.false(result);
      });
    });
  });
});
