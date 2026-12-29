import { currentURL, visit } from '@ember/test-helpers';
import { setupApplicationTest } from 'ember-qunit';
import { authenticateAdminMemberWithRole } from 'pix-admin/tests/helpers/test-init';
import { setupMirage } from 'pix-admin/tests/test-support/setup-mirage';
import { module, test } from 'qunit';

module('Acceptance | routes protection', function (hooks) {
  setupApplicationTest(hooks);
  setupMirage(hooks);

  module('When route is unknown', function () {
    module('When user is not authenticated', function () {
      test('should redirect to login page', async function (assert) {
        // when
        await visit('/unknown-route');

        // then
        assert.strictEqual(currentURL(), '/login');
      });
    });

    module('When user is authenticated', function () {
      test('should redirect to the organizations list page', async function (assert) {
        // given
        await authenticateAdminMemberWithRole({ isSuperAdmin: true })(server);

        // when
        await visit('/unknown-route/with/several/segments');

        // then
        assert.strictEqual(currentURL(), '/organizations/list');
      });
    });
  });

  module('When route is /organizations/new', function () {
    test('guest users are redirected to login page when visiting /organizations/new', async function (assert) {
      // when
      await visit('/organizations/new');

      // then
      assert.strictEqual(currentURL(), '/login');
    });

    test('authenticated users can visit /organizations/new', async function (assert) {
      // given
      await authenticateAdminMemberWithRole({ isSuperAdmin: true })(server);

      // when
      await visit('/organizations/new');

      // then
      assert.strictEqual(currentURL(), '/organizations/new');
    });
  });

  module('When route is /organizations/list', function () {
    test('guest users are redirected to login page when visiting /organizations/list', async function (assert) {
      // when
      await visit('/organizations/list');

      // then
      assert.strictEqual(currentURL(), '/login');
    });
  });

  module('When route is /sessions', function () {
    test('guest users are redirected to login page when visiting /sessions', async function (assert) {
      // when
      await visit('/sessions');

      // then
      assert.strictEqual(currentURL(), '/login');
    });
  });
});
