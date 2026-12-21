import { render } from '@1024pix/ember-testing-library';
import OfferEvolvingInfo from 'pix-orga/components/places/offer-evolving-info';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Places | OfferEvolvingInfo', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it should render offer evolving info block with link to the user guide', async function (assert) {
    // when
    const screen = await render(<template><OfferEvolvingInfo /></template>);

    // then
    assert.dom(screen.getByRole('heading', { name: t('pages.credits.info.title'), level: 2 })).exists();
    assert.dom(screen.getByText(t('pages.credits.info.description').trim())).exists();
    const link = screen.getByRole('link', { name: (value) => value.includes(t('pages.credits.info.link-label')) });
    assert.dom(link).hasAttribute('href', t('pages.credits.info.link'));
  });
});
