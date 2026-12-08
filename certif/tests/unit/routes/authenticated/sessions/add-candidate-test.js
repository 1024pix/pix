import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';
import sinon from 'sinon';

module('Unit | Route | authenticated/sessions/add-candidate', function (hooks) {
  setupTest(hooks);
  let route;

  hooks.beforeEach(function () {
    route = this.owner.lookup('route:authenticated/sessions/add-candidate');
    route.currentUser = { checkRestrictedAccess: sinon.stub(), updateCurrentCertificationCenter: sinon.stub() };
  });

  module('#model', function () {
    const countries = Symbol('countries');

    function stubFindRecord(session) {
      const findRecord = sinon.stub();
      findRecord.withArgs('session', '123').resolves(session);
      return findRecord;
    }

    test('it should return the session and the countries', async function (assert) {
      // given
      const session = { canEnrolCandidates: true };
      route.store.findRecord = stubFindRecord(session);
      route.store.peekAll = sinon.stub().returns([]);
      route.store.findAll = sinon.stub().resolves(countries);

      // when
      const model = await route.model({ session_id: '123' });

      // then
      sinon.assert.calledOnceWithExactly(route.store.findRecord, 'session', '123');
      sinon.assert.calledWith(route.store.findAll, 'country');
      assert.deepEqual(model, { session, countries });
    });

    test('it should not fetch the countries when they are already loaded', async function (assert) {
      // given
      const session = { canEnrolCandidates: true };
      const loadedCountries = [Symbol('country')];
      route.store.findRecord = stubFindRecord(session);
      route.store.peekAll = sinon.stub().returns(loadedCountries);
      route.store.findAll = sinon.stub().resolves(countries);

      // when
      const model = await route.model({ session_id: '123' });

      // then
      sinon.assert.notCalled(route.store.findAll);
      assert.deepEqual(model, { session, countries: loadedCountries });
    });

    test('it should redirect to the sessions list when candidates can no longer be enrolled', async function (assert) {
      // given
      const transition = Symbol('transition');
      route.router = { replaceWith: sinon.stub().returns(transition) };
      route.store.findRecord = stubFindRecord({ canEnrolCandidates: false });
      route.store.peekAll = sinon.stub().returns([]);
      route.store.findAll = sinon.stub().resolves(countries);

      // when
      const model = await route.model({ session_id: '123' });

      // then
      sinon.assert.calledWith(route.router.replaceWith, 'authenticated.sessions');
      sinon.assert.notCalled(route.store.findAll);
      assert.strictEqual(model, transition);
    });
  });

  module('#afterModel', function () {
    const model = { session: { id: '123', certificationCenterId: 456 } };

    test('it should redirect to the session candidates when the certification center manages students', function (assert) {
      // given
      const transition = Symbol('transition');
      route.router = { replaceWith: sinon.stub().returns(transition) };
      route.currentUser.currentAllowedCertificationCenterAccess = { isScoManagingStudents: true };

      // when
      const result = route.afterModel(model);

      // then
      sinon.assert.calledWith(
        route.router.replaceWith,
        'authenticated.sessions.details.certification-candidates',
        '123',
      );
      assert.strictEqual(result, transition);
    });
  });
});
