import { render, within } from '@1024pix/ember-testing-library';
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
    const availableCard = screen
      .getByText(t('components.organizations.credits.statistics.available.title'))
      .closest('dl');
    assert
      .dom(within(availableCard).getByRole('definition'))
      .hasText(`70 ${t('components.organizations.credits.statistics.total', { count: 70, total: 100 })}`);

    const consumedCard = screen
      .getByText(t('components.organizations.credits.statistics.consumed.title'))
      .closest('dl');
    assert
      .dom(within(consumedCard).getByRole('definition'))
      .hasText(`30 ${t('components.organizations.credits.statistics.total', { count: 30, total: 100 })}`);
  });
});
