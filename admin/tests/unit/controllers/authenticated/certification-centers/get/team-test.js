import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import setupIntl from 'pix-admin/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Controller | authenticated/certification-centers/get/team', function (hooks) {
  setupTest(hooks);
  setupIntl(hooks, 'fr');

  module('#updateEmailErrorMessage', function () {
    test('should set email error message if email syntax is invalid', function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
      controller.userEmailToAdd = 'an invalid email';

      // when
      controller.updateEmailErrorMessage();

      // then
      assert.strictEqual(controller.errorMessage, controller.EMAIL_INVALID_ERROR_MESSAGE);
    });

    test('should set email error message to null if email is empty', function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
      controller.errorMessage = 'error message';
      controller.userEmailToAdd = '';

      // when
      controller.updateEmailErrorMessage();

      // then
      assert.strictEqual(controller.errorMessage, null);
    });
  });

  module('#isDisabled', function () {
    test('should be disabled if the email is empty', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
      controller.userEmailToAdd = '';

      // when / then
      assert.true(controller.isDisabled);
    });
  });

  module('#addCertificationCenterMembership', function () {
    module('when email is valid', function () {
      test('should create a certificationCenterMembership', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        const emailWithSpaces = ' test@example.net ';
        controller.userEmailToAdd = emailWithSpaces;
        sinon.stub(controller.router, 'refresh');
        controller.pixToast = {
          sendSuccessNotification: sinon.stub(),
        };
        controller.model = {
          certificationCenterMemberships: {},
          certificationCenterId: 666,
        };

        const store = this.owner.lookup('service:store');
        const saveStub = sinon.stub();
        store.createRecord = sinon.stub();
        store.createRecord.returns({ save: saveStub.resolves() });

        // when
        const event = { preventDefault() {} };
        await controller.addCertificationCenterMembership(event);

        // then
        sinon.assert.calledWith(store.createRecord, 'certification-center-membership');
        sinon.assert.calledWith(saveStub, {
          adapterOptions: {
            createByEmail: true,
            certificationCenterId: 666,
            email: emailWithSpaces.trim(),
          },
        });
        sinon.assert.calledWith(controller.router.refresh, 'authenticated.certification-centers.get.team');
        assert.ok(true);
      });

      test('should not set any error message', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        const emailWithSpaces = ' test@example.net ';
        sinon.stub(controller.router, 'refresh');
        controller.userEmailToAdd = emailWithSpaces;

        const store = this.owner.lookup('service:store');
        const saveStub = sinon.stub();
        store.createRecord = sinon.stub();
        store.createRecord.returns({ save: saveStub.resolves() });

        // when
        const event = { preventDefault() {} };
        await controller.addCertificationCenterMembership(event);

        // then
        assert.strictEqual(controller.errorMessage, null);
      });

      test('should send success notification', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        const emailWithSpaces = ' test@example.net ';
        controller.userEmailToAdd = emailWithSpaces;
        sinon.stub(controller.router, 'refresh');
        controller.model = {
          certificationCenterId: 666,
        };
        controller.pixToast = {
          sendSuccessNotification: sinon.stub(),
        };

        const store = this.owner.lookup('service:store');
        const saveStub = sinon.stub();
        store.createRecord = sinon.stub();
        store.createRecord.returns({ save: saveStub.resolves() });

        // when
        const event = { preventDefault() {} };
        await controller.addCertificationCenterMembership(event);

        // then
        sinon.assert.called(controller.pixToast.sendSuccessNotification);
        assert.ok(true);
      });
    });

    module('when email is not valid', function () {
      test('should set error message if the email is empty', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        controller.userEmailToAdd = '';

        // when
        const event = { preventDefault() {} };
        await controller.addCertificationCenterMembership(event);

        // then
        assert.strictEqual(controller.errorMessage, controller.EMAIL_REQUIRED_ERROR_MESSAGE);
      });

      test('should set error message if the email syntax is invalid', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        controller.userEmailToAdd = 'an invalid email';

        // when
        const event = { preventDefault() {} };
        await controller.addCertificationCenterMembership(event);

        // then
        assert.strictEqual(controller.errorMessage, controller.EMAIL_INVALID_ERROR_MESSAGE);
      });
    });

    module('when API response is not OK', function () {
      module('when the response error does not contains any errors property', function () {
        test('should send default error notification', async function (assert) {
          // given
          const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
          controller.userEmailToAdd = 'test@example.net';

          controller.model = {
            certificationCenterId: 666,
          };

          const store = this.owner.lookup('service:store');
          const saveStub = sinon.stub();
          store.createRecord = sinon.stub();
          store.createRecord.returns({ save: saveStub.rejects({ errors: [{ title: 'une erreur' }] }) });

          const notificationErrorStub = sinon.stub();
          class NotificationsStub extends Service {
            sendErrorNotification = notificationErrorStub;
          }
          this.owner.register('service:pixToast', NotificationsStub);

          // when
          const event = { preventDefault() {} };
          await controller.addCertificationCenterMembership(event);

          // then
          sinon.assert.calledWith(notificationErrorStub, { message: controller.ERROR_MESSAGES.DEFAULT });
          assert.ok(true);
        });
      });

      module('when the response error contains an errors property', () => {
        test('should send a specific error notification for http error 400, 404 and 412', async function (assert) {
          // given
          const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');

          controller.pixToast = {
            sendErrorNotification: sinon.stub(),
          };
          controller.model = {
            certificationCenterId: 666,
          };

          const store = this.owner.lookup('service:store');
          const saveStub = sinon.stub();
          const responseError = {
            errors: [
              { title: 'a title', status: '400' },
              { title: 'a title', status: '404' },
              { title: 'a title', status: '412' },
            ],
          };
          store.createRecord = sinon.stub();
          store.createRecord.returns({ save: saveStub.throws(responseError) });

          const notificationErrorStub = sinon.stub();
          class NotificationsStub extends Service {
            sendErrorNotification = notificationErrorStub;
          }
          this.owner.register('service:pixToast', NotificationsStub);

          controller.userEmailToAdd = 'test@example.net';

          // when
          const event = { preventDefault() {} };
          await controller.addCertificationCenterMembership(event);

          // then
          sinon.assert.calledWith(notificationErrorStub, { message: controller.ERROR_MESSAGES.STATUS_400 });
          sinon.assert.calledWith(notificationErrorStub, { message: controller.ERROR_MESSAGES.STATUS_404 });
          sinon.assert.calledWith(notificationErrorStub, {
            message: controller.ERROR_MESSAGES.STATUS_412,
          });
          assert.ok(true);
        });
      });
    });
  });

  module('#updateCertificationCenterMembershipRole', function (hooks) {
    let certificationCenterMembership, notifications;

    hooks.beforeEach(function () {
      certificationCenterMembership = {
        save: sinon.stub(),
        rollbackAttributes: sinon.stub(),
      };
      notifications = {
        sendErrorNotification: sinon.stub(),
        sendSuccessNotification: sinon.stub(),
      };
    });

    module('when certification center membership is saved', function () {
      test('calls success method from notifications service', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        controller.pixToast = notifications;
        certificationCenterMembership.save.resolves();

        // when
        await controller.updateCertificationCenterMembershipRole(certificationCenterMembership);

        // then
        sinon.assert.calledOnce(certificationCenterMembership.save);
        sinon.assert.calledOnce(controller.pixToast.sendSuccessNotification);
        sinon.assert.notCalled(certificationCenterMembership.rollbackAttributes);
        sinon.assert.notCalled(controller.pixToast.sendErrorNotification);
        assert.ok(true);
      });
    });

    module('when an error occurs during certification center membership save', function () {
      test('calls error method from notifications service', async function (assert) {
        // given
        const controller = this.owner.lookup('controller:authenticated/certification-centers/get/team');
        controller.pixToast = notifications;
        certificationCenterMembership.save.rejects();

        // when
        await controller.updateCertificationCenterMembershipRole(certificationCenterMembership);

        // then
        sinon.assert.calledOnce(certificationCenterMembership.save);
        sinon.assert.notCalled(controller.pixToast.sendSuccessNotification);
        sinon.assert.calledOnce(certificationCenterMembership.rollbackAttributes);
        sinon.assert.calledOnce(controller.pixToast.sendErrorNotification);
        assert.ok(true);
      });
    });
  });
});
