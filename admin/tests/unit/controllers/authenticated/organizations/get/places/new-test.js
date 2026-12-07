import { setupTest } from 'ember-qunit';
import setupIntl, { t } from 'pix-admin/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Controller | authenticated/organizations/places/new', function (hooks) {
  setupTest(hooks);
  setupIntl(hooks);
  let controller;

  hooks.beforeEach(function () {
    controller = this.owner.lookup('controller:authenticated.organizations.get.places.new');
  });

  module('#create', function () {
    module('when places lot is saved', function () {
      test('it displays success notification', async function (assert) {
        // given
        const notifications = {
          sendSuccessNotification: sinon.stub(),
        };
        const router = {
          transitionTo: sinon.stub(),
        };
        const model = {
          organizationId: 11,
          setProperties: sinon.stub(),
          save: sinon.stub(),
        };
        const attrtibutes = {
          count: 12,
        };

        controller.set('model', model);
        controller.set('pixToast', notifications);
        controller.set('router', router);

        await controller.create(attrtibutes);

        sinon.assert.calledWith(model.setProperties, attrtibutes);
        sinon.assert.calledWith(model.save, { adapterOptions: { organizationId: model.organizationId } });
        sinon.assert.calledWith(notifications.sendSuccessNotification, { message: 'Le lot de place est enregistré.' });
        assert.ok(true);
      });
    });

    module('when places lot is saved not', function () {
      test('it displays error notification', async function (assert) {
        // given
        const notifications = {
          sendErrorNotification: sinon.stub(),
        };
        const router = {
          transitionTo: sinon.stub(),
        };
        const model = {
          organizationId: 11,
          setProperties: sinon.stub(),
          save: sinon.stub().rejects(),
          errors: Symbol('error'),
        };
        const attrtibutes = {
          count: 12,
        };

        controller.set('model', model);
        controller.set('pixToast', notifications);
        controller.set('router', router);

        await controller.create(attrtibutes);

        sinon.assert.calledWith(notifications.sendErrorNotification, {
          message: 'Erreur lors de la création du lot de place.',
        });
        assert.strictEqual(controller.errors, model.errors);
      });
    });

    module('when the places lot expires after the places contract', function () {
      test('it displays an error notification holding the contract end date', async function (assert) {
        // given
        const notifications = {
          sendErrorNotification: sinon.stub(),
        };
        const router = {
          transitionTo: sinon.stub(),
        };
        const model = {
          organizationId: 11,
          setProperties: sinon.stub(),
          save: sinon.stub().rejects({
            errors: [
              {
                code: 'PLACES_LOT_EXTENDS_PLACES_CONTRACT_END',
                meta: { placesContractEndDate: '2027-08-31' },
              },
            ],
          }),
          errors: Symbol('error'),
        };
        const attributes = {
          count: 12,
        };

        controller.set('model', model);
        controller.set('pixToast', notifications);
        controller.set('router', router);

        // when
        await controller.create(attributes);

        // then
        sinon.assert.calledWith(notifications.sendErrorNotification, {
          message: t(
            'components.organizations.places.creation.notifications.errors.PLACES_LOT_EXTENDS_PLACES_CONTRACT_END',
            { placesContractEndDate: '31/08/2027' },
          ),
        });
        assert.ok(true);
      });
    });
  });
});
