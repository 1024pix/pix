import { render } from '@1024pix/ember-testing-library';
import Service from '@ember/service';
import ConnectionMethodsPanel from 'mon-pix/components/user-account/connection-methods-panel';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | user-account | connection-methods-panel', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('when user has a PIX authentication method', function () {
    test('lists email, username and password with edit actions', async function (assert) {
      // given
      const onEnableEmailEditionMode = sinon.stub();
      const onEnablePasswordEditionMode = sinon.stub();
      const user = { email: 'john.doe@example.net', username: 'john.doe0101' };
      const authenticationMethods = [{ identityProvider: 'PIX' }];
      const accountInfo = { canAddEmailConnectionMethod: false };

      // when
      const screen = await render(
        <template>
          <ConnectionMethodsPanel
            @user={{user}}
            @authenticationMethods={{authenticationMethods}}
            @accountInfo={{accountInfo}}
            @onEnableEmailEditionMode={{onEnableEmailEditionMode}}
            @onEnablePasswordEditionMode={{onEnablePasswordEditionMode}}
          />
        </template>,
      );

      // then
      assert.dom(screen.getByText(t('pages.user-account.connexion-methods.email'))).exists();
      assert.dom(screen.getByText('john.doe@example.net')).exists();
      assert.dom(screen.getByText(t('pages.user-account.connexion-methods.username'))).exists();
      assert.dom(screen.getByText('john.doe0101')).exists();
      assert.dom(screen.getByText(t('pages.user-account.connexion-methods.password'))).exists();
      assert
        .dom(screen.getByRole('button', { name: t('pages.user-account.connexion-methods.edit-email-button') }))
        .exists();
      assert
        .dom(screen.getByRole('button', { name: t('pages.user-account.connexion-methods.edit-password-button') }))
        .exists();
    });
  });

  module('when user email is confirmed', function () {
    test('displays the verified email notice', async function (assert) {
      // given
      const user = { email: 'john.doe@example.net', emailConfirmed: true };
      const authenticationMethods = [{ identityProvider: 'PIX' }];
      const accountInfo = { canAddEmailConnectionMethod: false };

      // when
      const screen = await render(
        <template>
          <ConnectionMethodsPanel
            @user={{user}}
            @authenticationMethods={{authenticationMethods}}
            @accountInfo={{accountInfo}}
          />
        </template>,
      );

      // then
      assert.dom(screen.getByText(t('pages.user-account.email-confirmed'))).exists();
    });
  });

  module('when user email is not confirmed', function () {
    test('does not display the verified email notice', async function (assert) {
      // given
      const user = { email: 'john.doe@example.net', emailConfirmed: false };
      const authenticationMethods = [{ identityProvider: 'PIX' }];
      const accountInfo = { canAddEmailConnectionMethod: false };

      // when
      const screen = await render(
        <template>
          <ConnectionMethodsPanel
            @user={{user}}
            @authenticationMethods={{authenticationMethods}}
            @accountInfo={{accountInfo}}
          />
        </template>,
      );

      // then
      assert.dom(screen.queryByText(t('pages.user-account.email-confirmed'))).doesNotExist();
    });
  });

  module('when user can add an email connection method', function () {
    test('displays an add-email button labelled from the component namespace', async function (assert) {
      // given
      const onEnableEmailEditionMode = sinon.stub();
      const user = { email: 'only.sso@example.net' };
      const authenticationMethods = [{ identityProvider: 'FRANCE_CONNECT' }];
      const accountInfo = { canAddEmailConnectionMethod: true };

      // when
      const screen = await render(
        <template>
          <ConnectionMethodsPanel
            @user={{user}}
            @authenticationMethods={{authenticationMethods}}
            @accountInfo={{accountInfo}}
            @onEnableEmailEditionMode={{onEnableEmailEditionMode}}
          />
        </template>,
      );

      // then
      assert
        .dom(screen.getByRole('button', { name: t('pages.user-account.connexion-methods.add-email-button') }))
        .exists();
    });
  });

  module('other authentication methods', function () {
    test('lists the GAR authentication method', async function (assert) {
      // given
      const user = {};
      const authenticationMethods = [{ identityProvider: 'GAR' }];
      const accountInfo = {};

      // when
      const screen = await render(
        <template>
          <ConnectionMethodsPanel
            @user={{user}}
            @authenticationMethods={{authenticationMethods}}
            @accountInfo={{accountInfo}}
          />
        </template>,
      );

      // then
      assert.dom(screen.getByText(t('pages.user-account.connexion-methods.authentication-methods.label'))).exists();
      assert.dom(screen.getByText(t('pages.user-account.connexion-methods.authentication-methods.gar'))).exists();
    });

    test('lists the OIDC authentication methods with their organization name', async function (assert) {
      // given
      class OidcIdentityProvidersStub extends Service {
        getIdentityProviderNamesByAuthenticationMethods() {
          return ['France Connect', 'Impots.gouv'];
        }
      }
      this.owner.register('service:oidcIdentityProviders', OidcIdentityProvidersStub);
      const user = {};
      const authenticationMethods = [{ identityProvider: 'FRANCE_CONNECT' }];
      const accountInfo = {};

      // when
      const screen = await render(
        <template>
          <ConnectionMethodsPanel
            @user={{user}}
            @authenticationMethods={{authenticationMethods}}
            @accountInfo={{accountInfo}}
          />
        </template>,
      );

      // then
      assert.dom(screen.getByText('Connexion via France Connect')).exists();
      assert.dom(screen.getByText('Connexion via Impots.gouv')).exists();
    });
  });
});
