import { render } from '@1024pix/ember-testing-library';
import Statistics from 'pix-admin/components/organizations/credits/statistics';
import { t } from 'pix-admin/tests/helpers/setup-intl';
import setupIntlRenderingTest from 'pix-admin/tests/helpers/setup-intl-rendering';
import { module, test } from 'qunit';

module('Integration | Component | organizations/credits/statistics', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it displays available and consumed credits', async function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const creditsStatistics = store.createRecord('organization-credits-statistic', {
      total: 100,
      consumed: 30,
      available: 70,
    });

    // when
    const screen = await render(<template><Statistics @creditsStatistics={{creditsStatistics}} /></template>);

    // then
    assert.dom(screen.getByText(t('components.organizations.credits.statistics.available.title'))).exists();
    assert.dom(screen.getByText('70')).exists();
    assert
      .dom(
        screen.getAllByText(
          t('components.organizations.credits.statistics.available.value', { count: 70, total: 100 }),
        )[0],
      )
      .exists();
    assert.dom(screen.getByText(t('components.organizations.credits.statistics.consumed.title'))).exists();
    assert.dom(screen.getByText('30')).exists();
    assert
      .dom(
        screen.getAllByText(
          t('components.organizations.credits.statistics.consumed.value', { count: 30, total: 100 }),
        )[1],
      )
      .exists();
  });
});
