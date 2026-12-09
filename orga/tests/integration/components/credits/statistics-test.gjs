import { render, within } from '@1024pix/ember-testing-library';
import Statistics from 'pix-orga/components/credits/statistics';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Credits::Statistics', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it should display available and consumed credits of active lots only', async function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const creditsLots = [
      store.createRecord('organization-credits-lot', {
        count: 30,
        consumedCount: 10,
        availableCount: 20,
        status: 'ACTIVE',
      }),
      store.createRecord('organization-credits-lot', {
        count: 25,
        consumedCount: 25,
        availableCount: 0,
        status: 'ACTIVE',
      }),
      store.createRecord('organization-credits-lot', {
        count: 100,
        consumedCount: 40,
        availableCount: 60,
        status: 'EXPIRED',
      }),
      store.createRecord('organization-credits-lot', {
        count: 50,
        consumedCount: 0,
        availableCount: 50,
        status: 'PENDING',
      }),
    ];

    // when
    const screen = await render(<template><Statistics @creditsLots={{creditsLots}} /></template>);

    // then
    assert
      .dom(_getCardValue(screen, t('pages.credits.statistics.available.title')))
      .hasText(`20 ${t('pages.credits.statistics.available.value', { count: 20, total: 55 })}`);
    assert
      .dom(_getCardValue(screen, t('pages.credits.statistics.consumed.title')))
      .hasText(`35 ${t('pages.credits.statistics.consumed.value', { count: 35, total: 55 })}`);
  });

  test('it should display zero credits when organization has no active lot', async function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const creditsLots = [
      store.createRecord('organization-credits-lot', {
        count: 10,
        consumedCount: 2,
        availableCount: 8,
        status: 'EXPIRED',
      }),
      store.createRecord('organization-credits-lot', {
        count: 50,
        consumedCount: 0,
        availableCount: 50,
        status: 'PENDING',
      }),
    ];

    // when
    const screen = await render(<template><Statistics @creditsLots={{creditsLots}} /></template>);

    // then
    assert
      .dom(_getCardValue(screen, t('pages.credits.statistics.available.title')))
      .hasText(`0 ${t('pages.credits.statistics.available.value', { count: 0, total: 0 })}`);
    assert
      .dom(_getCardValue(screen, t('pages.credits.statistics.consumed.title')))
      .hasText(`0 ${t('pages.credits.statistics.consumed.value', { count: 0, total: 0 })}`);
  });
});

function _getCardValue(screen, title) {
  return within(screen.getByText(title).closest('dl')).getByRole('definition');
}
