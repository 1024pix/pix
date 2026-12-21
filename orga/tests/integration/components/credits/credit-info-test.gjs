import { render } from '@1024pix/ember-testing-library';
import CreditInfo from 'pix-orga/components/credits/credit-info';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Credits | CreditInfo', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it should display credits offer evolution information with external link to the help desk', async function (assert) {
    // when
    const screen = await render(<template><CreditInfo /></template>);

    // then
    assert.ok(screen.getByRole('heading', { name: t('pages.credits.info.title'), level: 2 }));
    assert.ok(screen.getByText(t('pages.credits.info.description').trim()));
    const link = screen.getByRole('link', { name: (value) => value.includes(t('pages.credits.info.link-label')) });
    assert.dom(link).hasAttribute('href', t('pages.credits.info.link'));
  });
});
