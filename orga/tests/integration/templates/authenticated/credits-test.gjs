import { render } from '@1024pix/ember-testing-library';
import Credits from 'pix-orga/templates/authenticated/credits';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Template | authenticated/credits', function (hooks) {
  setupIntlRenderingTest(hooks);

  let store;

  hooks.beforeEach(function () {
    store = this.owner.lookup('service:store');
  });

  test('it displays the places purchase history when organization has places lots', async function (assert) {
    // given
    const model = {
      creditsLots: [],
      placesLots: [
        store.createRecord('organization-places-lot', {
          count: 123,
          activationDate: new Date('2021-09-23'),
          expirationDate: new Date('2022-09-23'),
          status: 'EXPIRED',
        }),
      ],
    };

    // when
    const screen = await render(<template><Credits @model={{model}} /></template>);

    // then
    assert.ok(screen.getByRole('heading', { name: t('pages.places.places-lots.table.title') }));
    assert.ok(screen.getByRole('table', { name: t('pages.places.places-lots.table.caption') }));
    assert.ok(screen.getByRole('cell', { name: '123' }));
  });

  test('it does not display the places purchase history when organization has no places lots', async function (assert) {
    // given
    const model = { creditsLots: [], placesLots: [] };

    // when
    const screen = await render(<template><Credits @model={{model}} /></template>);

    // then
    assert.notOk(screen.queryByRole('heading', { name: t('pages.places.places-lots.table.title') }));
    assert.notOk(screen.queryByText(t('pages.places.places-lots.table.empty-state')));
  });
});
