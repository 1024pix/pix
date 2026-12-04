import { clickByText, render, within } from '@1024pix/ember-testing-library';
import Places from 'pix-admin/components/organizations/places';
import { t } from 'pix-admin/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Organizations | Places', function (hooks) {
  setupIntlRenderingTest(hooks);

  let store;
  let currentUser;

  hooks.beforeEach(async function () {
    store = this.owner.lookup('service:store');
    currentUser = this.owner.lookup('service:currentUser');
  });

  test('displays the places statistics', async function (assert) {
    // given
    currentUser.adminMember = { isSuperAdmin: false };
    const places = [];

    // when
    const screen = await render(<template><Places @places={{places}} /></template>);

    // then
    assert.dom(screen.getByText(t('components.organizations.places.statistics.available-seats-count.title'))).exists();
    assert.dom(screen.getByText(t('components.organizations.places.statistics.occupied-seats-count.title'))).exists();
  });

  module('When user is superAdmin', function (hooks) {
    hooks.beforeEach(async function () {
      currentUser.adminMember = { isSuperAdmin: true };
    });

    test('it should display button to add places', async function (assert) {
      //Given
      const places = [];

      // when
      const screen = await render(<template><Places @places={{places}} /></template>);

      // then
      assert.dom(screen.getByText('Ajouter des places')).exists();
    });

    module('Display places', function () {
      test('it should display title and no results text', async function (assert) {
        //Given
        const places = [];

        // when
        const screen = await render(<template><Places @places={{places}} /></template>);

        // then
        assert.dom(screen.getByText('Historique des lots')).exists();
        assert.dom(screen.queryByText('Nombre')).doesNotExist();
        assert.dom(screen.getByText('Aucun lot de places saisi')).exists();
      });

      test('it should display places', async function (assert) {
        // given
        const places = [
          store.createRecord('organization-place', {
            count: 7777,
            reference: 'FFVII',
            category: 'FULL_RATE',
            status: 'ACTIVE',
            activationDate: '1997-01-31',
            expirationDate: '2100-12-31',
            createdAt: '1996-01-12',
            creatorFullName: 'Hironobu Sakaguchi',
          }),
        ];

        // when
        const screen = await render(<template><Places @places={{places}} /></template>);

        // then
        assert.dom(screen.queryByText('Aucun résultat')).doesNotExist();
        assert.dom(screen.getByText('7777')).exists();
      });

      test('it should display modal to delete places lot', async function (assert) {
        // given
        const places = [
          store.createRecord('organization-place', {
            count: 7777,
            reference: 'FFVII',
            category: 'FULL_RATE',
            status: 'ACTIVE',
            activationDate: '1997-01-31',
            expirationDate: '2100-12-31',
            createdAt: '1996-01-12',
            creatorFullName: 'Hironobu Sakaguchi',
          }),
        ];

        // when
        const screen = await render(<template><Places @places={{places}} /></template>);
        await clickByText('Supprimer');

        // then
        assert.dom(screen.getByText('Supprimer un lot de place')).exists();
      });
    });
  });

  module('When user is support', function (hooks) {
    hooks.beforeEach(async function () {
      currentUser.adminMember = { isSupport: true };
    });

    test('it should not display button to add places', async function (assert) {
      // given
      const places = [];

      // when
      const screen = await render(<template><Places @places={{places}} /></template>);

      // then
      assert.dom(screen.queryByText('Ajouter des places')).doesNotExist();
    });

    test('it should not display button to delete places lot', async function (assert) {
      // given
      const places = [
        store.createRecord('organization-place', {
          count: 7777,
          reference: 'FFVII',
          category: 'FULL_RATE',
          status: 'ACTIVE',
          activationDate: '1997-01-31',
          expirationDate: '2100-12-31',
          createdAt: '1996-01-12',
          creatorFullName: 'Hironobu Sakaguchi',
        }),
      ];

      // when
      const screen = await render(<template><Places @places={{places}} /></template>);

      // then
      assert.dom(screen.queryByText('Supprimer')).doesNotExist();
    });
  });

  test('Displays Information Banner with latest expiration date', async function (assert) {
    // given
    currentUser.adminMember = { isSuperAdmin: false };
    const maxExpirationLot = store.createRecord('organization-place', {
      count: 1111,
      reference: 'FFVII',
      category: 'FULL_RATE',
      status: 'ACTIVE',
      activationDate: '2026-01-31',
      expirationDate: '2027-12-31',
      createdAt: '2025-01-12',
      creatorFullName: 'Hironobu Sakaguchi',
    });
    const places = [
      store.createRecord('organization-place', {
        count: 7777,
        reference: 'FFVII',
        category: 'FULL_RATE',
        status: 'ACTIVE',
        activationDate: '2026-01-31',
        expirationDate: '2026-12-31',
        createdAt: '2025-01-12',
        creatorFullName: 'Hironobu Sakaguchi',
      }),
      maxExpirationLot,
    ];

    // when
    const screen = await render(<template><Places @places={{places}} /></template>);
    const banner = screen.getByRole('alert');

    // then
    assert.dom(within(banner).getByText(t('components.organizations.places.information-banner.title'))).exists();
    assert.dom(banner).includesText('31/12/2027');
  });
});
