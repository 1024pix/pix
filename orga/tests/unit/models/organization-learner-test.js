import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module('Unit | Model | organization-learner', function (hooks) {
  setupTest(hooks);

  let store;

  hooks.beforeEach(function () {
    store = this.owner.lookup('service:store');
  });

  module('#authenticationMethodsList', function () {
    module('when there is no known authentication method', function () {
      test('it should return "none" when authenticationMethods is undefined', function (assert) {
        // given
        const organizationLearner = store.createRecord('organization-learner', {});

        // when
        const authenticationMethods = organizationLearner.authenticationMethodsList;

        // then
        assert.deepEqual(authenticationMethods, ['none']);
      });

      test('it should return "none" when all fields are null', function (assert) {
        // given
        const organizationLearner = store.createRecord('organization-learner', {
          email: null,
          username: null,
          authenticationMethods: null,
        });

        // when
        const authenticationMethods = organizationLearner.authenticationMethodsList;

        // then
        assert.deepEqual(authenticationMethods, ['none']);
      });
    });

    module('when there is a single authentication method', function () {
      test('it should return "email" when learner has an email', function (assert) {
        // given
        const organizationLearner = store.createRecord('organization-learner', {
          email: 'blueivy.carter@example.net',
        });

        // when
        const authenticationMethods = organizationLearner.authenticationMethodsList;

        // then
        assert.deepEqual(authenticationMethods, ['email']);
      });

      test('it should return "identifiant" when learner has a username', function (assert) {
        // given
        const organizationLearner = store.createRecord('organization-learner', {
          username: 'blueivy.carter0701',
        });

        // when
        const authenticationMethods = organizationLearner.authenticationMethodsList;

        // then
        assert.deepEqual(authenticationMethods, ['identifiant']);
      });

      test('it should return "mediacentre" when authenticationMethods includes GAR', function (assert) {
        // given
        const organizationLearner = store.createRecord('organization-learner', {
          authenticationMethods: ['PIX', 'GAR'],
        });

        // when
        const authenticationMethods = organizationLearner.authenticationMethodsList;

        // then
        assert.deepEqual(authenticationMethods, ['mediacentre']);
      });
    });

    module('when there are multiple authentication methods', function () {
      test('it should return all of them without "none"', function (assert) {
        // given
        const organizationLearner = store.createRecord('organization-learner', {
          email: 'blueivy.carter@example.net',
          username: 'blueivy.carter0701',
          authenticationMethods: ['PIX', 'GAR'],
        });

        // when
        const authenticationMethods = organizationLearner.authenticationMethodsList;

        // then
        assert.deepEqual(authenticationMethods, ['email', 'identifiant', 'mediacentre']);
      });
    });
  });
});
