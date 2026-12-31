import { visit } from '@1024pix/ember-testing-library';
import { setupApplicationTest } from 'ember-qunit';
import { Response } from 'miragejs';
import setupIntl, { t } from 'pix-admin/tests/helpers/setup-intl';
import { setupMirage } from 'pix-admin/tests/test-support/setup-mirage';
import { module, test } from 'qunit';

module('Acceptance | Application error', function (hooks) {
  setupApplicationTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks);

  module('when the API is unavailable at application startup', function () {
    test('it sets the page title with Pix Admin and the error mention', async function (assert) {
      // given
      this.server.get('/feature-toggles', () => new Response(500));

      // when
      await visit('/');

      // then
      assert.strictEqual(document.title, `${t('pages.application-error.page-title')} | ${t('common.pix-admin')}`);
    });

    test('it displays Pix Admin logo, the error title and messages', async function (assert) {
      // given
      this.server.get('/feature-toggles', () => new Response(500));

      // when
      const screen = await visit('/');

      // then
      assert.ok(screen.getByRole('img', { name: t('common.pix-admin') }));
      assert.ok(screen.getByRole('heading', { level: 1, name: t('pages.application-error.title') }));
      assert.ok(screen.getByText(t('pages.application-error.message')));
      assert.ok(screen.getByText(t('pages.application-error.try-again-later')));
    });
  });
});
