import Service from '@ember/service';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | Certifications | Information', function (hooks) {
  setupTest(hooks);

  module('model', function () {
    test('should return certification candidate', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const certificationCandidate = store.createRecord('certification-candidate', {
        id: '1234',
        subscription: 'anySub',
      });
      const certificationInfo = store.createRecord('certification-info', {
        id: 'anySub',
      });
      const findRecordStub = sinon.stub();
      findRecordStub.withArgs('certification-candidate', '1234').resolves(certificationCandidate);
      findRecordStub.withArgs('certification-info', 'anySub').resolves(certificationInfo);
      const storeStub = Service.create({ findRecord: findRecordStub });
      const route = this.owner.lookup('route:authenticated/certifications.information');
      route.set('store', storeStub);

      // when
      const model = await route.model({ certification_candidate_id: '1234' });

      // then
      assert.deepEqual(model, {
        certificationCandidate,
        certificationInfo,
      });
    });

    module('when no candidate exist', function () {
      test('should return to certification form', async function (assert) {
        // given
        const findRecordStub = sinon.stub().rejects(new Error('404 not found'));
        const storeStub = Service.create({ findRecord: findRecordStub });
        const route = this.owner.lookup('route:authenticated/certifications.information');
        route.set('store', storeStub);
        route.router = { replaceWith: sinon.stub() };

        // when
        await route.model({ certification_candidate_id: '1234' });

        // then
        sinon.assert.calledWith(route.router.replaceWith, 'authenticated.certifications');
        assert.ok(true);
      });
    });
  });
});
