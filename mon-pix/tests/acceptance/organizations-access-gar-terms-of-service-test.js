import { visit } from '@1024pix/ember-testing-library';
import { click, currentURL, fillIn } from '@ember/test-helpers';
import { setupApplicationTest } from 'ember-qunit';
import { setupMirage } from 'mon-pix/tests/test-support/setup-mirage';
import { module, test } from 'qunit';

import { authenticate } from '../helpers/authentication';
import setupIntl, { t } from '../helpers/setup-intl';

module('Acceptance | Organizations | Access with GAR token and terms of service to accept', function (hooks) {
  setupApplicationTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks);

  test('redirects to campaign starting and not to terms-of-service route', async function (assert) {
    // given
    const campaign = server.create('campaign', { organizationId: 1 });
    const organizationToJoin = server.create('organization-to-join', {
      id: 1,
      isRestricted: true,
      type: 'SCO',
      code: campaign.code,
    });
    const user = server.create('user', 'withEmail', { pixAppTermsOfServiceStatus: 'update-requested' });
    await authenticate(user);

    server.get('/organizations-to-join/:code', () => {
      return organizationToJoin;
    });

    const externalUserToken =
      'aaa.' +
      btoa(
        '{"first_name":"JeanPrescrit","last_name":"Campagne","saml_id":"SamlId","source":"external","iat":1545321469,"exp":4702193958}',
      ) +
      '.bbb';

    // when
    const screen = await visit(`/campagnes?externalUser=${externalUserToken}`);
    await fillIn(screen.getByRole('textbox', { name: `${t('pages.fill-in-campaign-code.label')} *` }), campaign.code);
    await click(screen.getByRole('button', { name: t('pages.fill-in-campaign-code.start') }));
    await click(screen.getByRole('button', { name: 'Je commence' }));

    // then
    assert.strictEqual(currentURL(), `/organisations/${campaign.code}/prescrit/eleve`);
  });
});
