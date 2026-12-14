import { visit } from '@1024pix/ember-testing-library';
import { setupApplicationTest } from 'ember-qunit';
import { setupMirage } from 'pix-orga/tests/test-support/setup-mirage';
import { module, test } from 'qunit';

import authenticateSession from '../helpers/authenticate-session';
import setupIntl, { t } from '../helpers/setup-intl';
import { createPrescriberForOrganization } from '../helpers/test-init';

module('Acceptance | Credits', function (hooks) {
  setupApplicationTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks);

  test('it displays the entire credits lots page with the places purchase history of the organization', async function (assert) {
    // given
    const user = createPrescriberForOrganization({ lang: 'fr' }, {}, 'ADMIN', {
      CREDITS_MANAGEMENT: { active: true, params: null },
    });
    const organizationId = user.memberships.models[0].organizationId;
    server.create('organization-credits-lot', {
      organizationId,
      count: 500,
      availableCount: 300,
      consumedCount: 200,
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2027-01-01'),
      reference: 'REF-001',
      status: 'ACTIVE',
    });
    server.create('organization-places-lot', {
      organizationId,
      count: 123,
      activationDate: new Date('2021-09-23'),
      expirationDate: new Date('2022-09-23'),
      status: 'EXPIRED',
    });
    await authenticateSession(user.id);

    // when
    const screen = await visit('/credits');

    // then
    assert.ok(screen.getByRole('heading', { name: t('pages.credits.title'), level: 1 }));
    assert.ok(screen.getByRole('heading', { name: t('pages.credits.info.title'), level: 2 }));
    const termList = screen.getAllByRole('term');
    assert.strictEqual(termList[0].textContent.trim(), t('pages.credits.statistics.available.title'));
    assert.strictEqual(termList[1].textContent.trim(), t('pages.credits.statistics.consumed.title'));
    assert.ok(screen.getByRole('table', { name: t('pages.credits.credits-lots.table.caption') }));
    assert.ok(screen.getByRole('table', { name: t('pages.places.places-lots.table.caption') }));
  });
});
