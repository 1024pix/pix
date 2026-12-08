import { render } from '@1024pix/ember-testing-library';
import SessionDetailsCleaResultsDownload from 'pix-certif/components/sessions/session-details/clea-results-download';
import { PROCESSED } from 'pix-certif/models/session';
import { t } from 'pix-certif/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

module('Integration | Component | sessions | session-details | clea-results-download', function (hooks) {
  setupIntlRenderingTest(hooks, 'fr');

  module('when candidate acquired Clea', function () {
    test('it should display a button to download the candidate results', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const sessionId = store.createRecord('session', {
        id: '123',
        hasSomeCleaAcquired: true,
        status: PROCESSED,
      }).id;

      // when
      const screen = await render(<template><SessionDetailsCleaResultsDownload @sessionId={{sessionId}} /></template>);

      // then
      const pngDownloadLink = screen.getByRole('link', {
        name: `${t('pages.sessions.detail.panel-clea.link-text')} ${t('navigation.external-link-title')}`,
      });
      assert.dom(pngDownloadLink).hasAttribute('href', 'https://cleanumerique.org/');
    });
  });
});
