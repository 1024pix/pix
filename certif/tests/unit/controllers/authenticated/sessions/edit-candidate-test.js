import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Controller | authenticated/sessions/edit-candidate', function (hooks) {
  setupTest(hooks);

  let controller, candidateRecord;

  hooks.beforeEach(function () {
    controller = this.owner.lookup('controller:authenticated/sessions/edit-candidate');
    candidateRecord = {
      firstName: 'Lara',
      lastName: 'Pafromage',
      birthdate: '1985-08-23',
      accessibilityAdjustmentNeeded: false,
      setProperties: sinon.stub().callsFake(function (properties) {
        Object.assign(this, properties);
      }),
      save: sinon.stub().resolves(),
      rollbackAttributes: sinon.stub(),
    };
    controller.intl = { t: sinon.stub().returns('a message') };
    controller.pixToast = { sendSuccessNotification: sinon.stub(), sendErrorNotification: sinon.stub() };
    controller.pixMetrics = { trackEvent: sinon.stub() };
    controller.model = { sessionId: '123', candidate: candidateRecord };
  });

  module('#updateCertificationCandidate', function () {
    test('it should update and save the candidate', async function (assert) {
      // when
      const success = await controller.updateCertificationCandidate({
        firstName: 'Laura',
        lastName: 'Pafromage',
        birthdate: '1985-08-23',
        extraTimePercentage: '20',
      });

      // then
      assert.true(success);
      sinon.assert.calledWith(
        candidateRecord.setProperties,
        sinon.match({ firstName: 'Laura', extraTimePercentage: 0.2 }),
      );
      sinon.assert.calledWith(candidateRecord.save, { adapterOptions: { sessionId: '123' } });
      sinon.assert.calledWith(controller.intl.t, 'pages.sessions.detail.candidates.edit-form.notifications.success');
      sinon.assert.calledWith(controller.pixToast.sendSuccessNotification, { message: 'a message' });
      sinon.assert.notCalled(controller.pixMetrics.trackEvent);
    });

    module('when the candidate needs an accessibility adjustment', function () {
      test('it should track the accessibility adjustment event', async function (assert) {
        // when
        const success = await controller.updateCertificationCandidate({
          firstName: 'Lara',
          accessibilityAdjustmentNeeded: true,
        });

        // then
        assert.true(success);
        sinon.assert.calledOnceWithExactly(
          controller.pixMetrics.trackEvent,
          'certifCandidateAccessibilityAdjustmentNeeded',
        );
      });
    });

    module('when the update fails', function () {
      test('it should display an error message and rollback the candidate changes', async function (assert) {
        // given
        candidateRecord.save = sinon.stub().rejects({ errors: [{ status: '409' }] });

        // when
        const success = await controller.updateCertificationCandidate({
          firstName: 'Laura',
          accessibilityAdjustmentNeeded: true,
        });

        // then
        assert.false(success);
        sinon.assert.calledWith(
          controller.intl.t,
          'pages.sessions.detail.candidates.add-form.notifications.error-add-duplicate',
        );
        sinon.assert.calledWith(controller.pixToast.sendErrorNotification, { message: 'a message' });
        sinon.assert.calledOnce(candidateRecord.rollbackAttributes);
        sinon.assert.notCalled(controller.pixToast.sendSuccessNotification);
        sinon.assert.notCalled(controller.pixMetrics.trackEvent);
      });
    });
  });
});
