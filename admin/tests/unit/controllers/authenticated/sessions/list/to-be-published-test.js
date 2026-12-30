import EmberObject from '@ember/object';
import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Controller | authenticated/sessions/list/to-be-published', function (hooks) {
  setupTest(hooks);

  module('#publishSession', function () {
    test('should publish session', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const controller = this.owner.lookup('controller:authenticated.sessions.list.to-be-published');
      const publishSessionStub = sinon.stub().resolves();
      store.adapterFor = sinon.stub().returns({
        publishSession: publishSessionStub,
      });

      // when
      await controller.publishSession({ id: 1 });
      // then
      sinon.assert.called(publishSessionStub);
      assert.ok(true);
    });

    test('it should notify error on notifications service when publication fails', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const errorMock = sinon.stub();

      class NotificationsStub extends Service {
        sendErrorNotification = errorMock;
      }

      this.owner.register('service:pixToast', NotificationsStub);
      const controller = this.owner.lookup('controller:authenticated.sessions.list.to-be-published');
      const publishError = new Error('someError');
      const publishSessionStub = sinon.stub().rejects(publishError);
      store.adapterFor = sinon.stub().returns({
        publishSession: publishSessionStub,
      });

      // when
      await controller.publishSession({ id: 1 });

      // then
      sinon.assert.calledWith(errorMock, { message: publishError });
      assert.ok(true);
    });
  });

  module('#showConfirmModal', function () {
    test('should change shouldShowModal to true', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated.sessions.list.to-be-published');

      // when
      await controller.showConfirmModal();

      // then
      assert.ok(controller.shouldShowModal);
    });
  });

  module('#hideConfirmModal', function () {
    test('should change shouldShowModal to false', async function (assert) {
      // given
      const controller = this.owner.lookup('controller:authenticated.sessions.list.to-be-published');

      // when
      await controller.hideConfirmModal();

      // then
      assert.notOk(controller.shouldShowModal);
    });
  });

  module('#batchPublishSessions', function () {
    test('should publish several sessions', async function (assert) {
      // given
      const successMock = sinon.stub();

      class NotificationsStub extends Service {
        sendSuccessNotification = successMock;
      }

      this.owner.register('service:pixToast', NotificationsStub);
      const store = this.owner.lookup('service:store');
      const controller = this.owner.lookup('controller:authenticated.sessions.list.to-be-published');
      const unloadRecord = sinon.stub().resolves();
      const sessions = [EmberObject.create({ id: 1, unloadRecord }), EmberObject.create({ id: 2, unloadRecord })];

      store.adapterFor = sinon.stub().returns({
        publishSessionInBatch: sinon.stub().resolves(),
      });

      controller.set('model', sessions);

      // when
      await controller.batchPublishSessions();

      // then
      sinon.assert.calledTwice(unloadRecord);
      sinon.assert.calledOnce(successMock);
      assert.ok(true);
    });

    test('should notify error on notifications service when publication fails', async function (assert) {
      // given
      const errorMock = sinon.stub();

      class NotificationsStub extends Service {
        sendErrorNotification = errorMock;
      }

      this.owner.register('service:pixToast', NotificationsStub);
      const store = this.owner.lookup('service:store');
      const controller = this.owner.lookup('controller:authenticated.sessions.list.to-be-published');

      const unloadRecord = sinon.stub().resolves();
      const sessions = [EmberObject.create({ id: 1, unloadRecord }), EmberObject.create({ id: 2, unloadRecord })];
      const response = {
        errors: [{ code: 'SESSION_PUBLICATION_BATCH_PARTIALLY_FAILED', details: 'Erreur dans la publication' }],
      };
      store.adapterFor = sinon.stub().returns({
        publishSessionInBatch: sinon.stub().resolves(response),
      });

      sinon.stub(controller.router, 'refresh');
      controller.set('model', sessions);

      // when
      await controller.batchPublishSessions();

      // then
      sinon.assert.calledWith(controller.router.refresh, 'authenticated.sessions.list');
      sinon.assert.calledWith(errorMock, {
        message: `Une ou plusieurs erreurs se sont produites, veuillez conserver la référence suivante pour investigation auprès de l'équipe technique : ${response.errors[0].detail}`,
      });
      assert.ok(true);
    });
  });
});
