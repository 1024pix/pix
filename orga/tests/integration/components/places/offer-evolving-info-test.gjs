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
    assert.dom(screen.getByRole('heading', { name: t('pages.places.offer-evolving-info.title'), level: 2 })).exists();
    assert.dom(screen.getByText(t('pages.places.offer-evolving-info.description').trim())).exists();
    assert.dom(screen.getByRole('link', { name: t('pages.places.offer-evolving-info.link-label') }));
  });
});
