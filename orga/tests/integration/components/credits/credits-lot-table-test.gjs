import { render } from '@1024pix/ember-testing-library';
import CreditsLotTable from 'pix-orga/components/credits/credits-lot-table';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | credits | CreditsLotTable', function (hooks) {
  setupIntlRenderingTest(hooks);
  let creditsLot, store;
  const count = 123;
  const activationDate = new Date('2021-09-23');
  const expirationDate = new Date('2022-09-23');
  const reference = 'REF123';
  const status = 'PENDING';

  hooks.beforeEach(function () {
    // given
    store = this.owner.lookup('service:store');
    creditsLot = store.createRecord('organization-credits-lot', {
      count,
      activationDate,
      expirationDate,
      reference,
      status,
    });
  });
  test('it should render a table with a title and a caption', async function (assert) {
    // when
    const creditsLots = [creditsLot];
    const screen = await render(<template><CreditsLotTable @creditsLots={{creditsLots}} /></template>);

    // then
    assert.ok(screen.getByRole('heading', t('pages.credits.credits-lots.table.title')));
    assert.ok(screen.getByRole('table', t('pages.credits.credits-lots.table.caption')));
  });
  test('it should render a table with a correct headers', async function (assert) {
    // when
    const creditsLots = [creditsLot];
    const screen = await render(<template><CreditsLotTable @creditsLots={{creditsLots}} /></template>);

    // then
    assert.ok(screen.getByRole('columnheader', { name: t('pages.credits.credits-lots.table.headers.count') }));
    assert.ok(
      screen.getByRole('columnheader', { name: t('pages.credits.credits-lots.table.headers.activation-date') }),
    );
    assert.ok(
      screen.getByRole('columnheader', { name: t('pages.credits.credits-lots.table.headers.expiration-date') }),
    );
    assert.ok(screen.getByRole('columnheader', { name: t('pages.credits.credits-lots.table.headers.reference') }));
    assert.ok(screen.getByRole('columnheader', { name: t('pages.credits.credits-lots.table.headers.status') }));
  });
  test('it should render a table with a place lots infos', async function (assert) {
    // when
    const creditsLots = [creditsLot];
    const screen = await render(<template><CreditsLotTable @creditsLots={{creditsLots}} /></template>);

    // then
    assert.ok(screen.getByRole('cell', { name: creditsLot.count }));
    assert.ok(screen.getByRole('cell', { name: '23/09/2021' }));
    assert.ok(screen.getByRole('cell', { name: '23/09/2022' }));
    assert.ok(screen.getByRole('cell', { name: 'REF123' }));
    assert.ok(screen.getByRole('cell', { name: t('pages.credits.credits-lots.statuses.pending') }));
  });
  test('it should render an empty state if there is no credits lots', async function (assert) {
    // when
    const creditsLots = [];
    const screen = await render(<template><CreditsLotTable @creditsLots={{creditsLots}} /></template>);

    // then
    assert.ok(screen.getByText(t('pages.credits.credits-lots.table.empty-state')));
    assert.notOk(screen.queryByRole('table', t('pages.credits.credits-lots.table.caption')));
  });
});
