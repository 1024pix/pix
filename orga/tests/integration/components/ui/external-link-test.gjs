import { render } from '@1024pix/ember-testing-library';
import ExternalLink from 'pix-orga/components/ui/external-link';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Ui | External Link', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it renders an external link', async function (assert) {
    //given
    const label = 'Mon lien';
    const href = 'https://pix.fr';

    //when
    const screen = await render(<template><ExternalLink @label={{label}} @link={{href}} /></template>);

    //then
    const link = screen.getByRole('link', { name: (value) => value.includes('Mon lien') });
    assert.dom(link).hasAttribute('href', 'https://pix.fr');
    assert.dom(link).hasAttribute('target', '_blank');
  });

  test('it renders a title on openNew icon for a11y', async function (assert) {
    //given
    const label = 'Mon lien';
    const href = 'https://pix.fr';

    //when
    const screen = await render(<template><ExternalLink @label={{label}} @link={{href}} /></template>);

    //then
    assert.dom(screen.getByRole('img', { name: t('navigation.external-link-title') })).exists();
  });
});
