import { PixButton, PixNotificationAlert } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';

const LABELS = 'pages.user-account.connexion-methods';

export default class ConnectionMethodsPanel extends Component {
  @service oidcIdentityProviders;

  get pixAuthenticationProviderItems() {
    const user = this.args.user;

    const items = [];

    if (this.shouldShowPixAuthenticationMethod) {
      if (user.email) {
        items.push({
          key: 'email',
          labelKey: `${LABELS}.email`,
          value: user.email,
          noticeKey: user.emailConfirmed ? 'pages.user-account.email-confirmed' : null,
          action: { labelKey: `${LABELS}.edit-email-button`, handler: this.args.onEnableEmailEditionMode },
        });
      }

      if (user.username) {
        items.push({
          key: 'username',
          labelKey: `${LABELS}.username`,
          value: user.username,
        });
      }

      items.push({
        key: 'password',
        labelKey: `${LABELS}.password`,
        value: '********',
        isSecret: true,
        action: {
          labelKey: `${LABELS}.edit-password-button`,
          handler: this.args.onEnablePasswordEditionMode,
        },
      });
    }

    if (this.canAddEmailConnectionMethod) {
      items.push({
        key: 'add-email',
        labelKey: `${LABELS}.email`,
        value: '—',
        action: { labelKey: `${LABELS}.add-email-button`, handler: this.args.onEnableEmailEditionMode },
      });
    }

    return items;
  }

  get otherAuthenticationMethodItems() {
    const items = [];
    const authenticationMethods = this.args.authenticationMethods ?? [];

    if (authenticationMethods.some(({ identityProvider }) => identityProvider === 'GAR')) {
      items.push({
        key: 'gar',
        labelKey: `${LABELS}.authentication-methods.label`,
        valueKey: `${LABELS}.authentication-methods.gar`,
      });
    }

    this.oidcIdentityProviders
      .getIdentityProviderNamesByAuthenticationMethods(authenticationMethods)
      .forEach((organizationName, index) => {
        items.push({
          key: `oidc-${index}`,
          labelKey: `${LABELS}.authentication-methods.other-authentication-label`,
          valueKey: `${LABELS}.authentication-methods.connection-via`,
          valueParams: { identityProviderOrganizationName: organizationName },
        });
      });

    return items;
  }

  get shouldShowPixAuthenticationMethod() {
    return (this.args.authenticationMethods ?? []).some(({ identityProvider }) => identityProvider === 'PIX');
  }

  get canAddEmailConnectionMethod() {
    return this.args.accountInfo?.canAddEmailConnectionMethod;
  }

  <template>
    {{#if this.pixAuthenticationProviderItems.length}}
      <section class="user-account-panel" aria-labelledby="email-and-password-title">
        <h2 class="user-account-panel__title" id="email-and-password-title">
          {{t "pages.user-account.connexion-methods.email-and-password-title"}}
        </h2>

        <dl class="user-account-panel__list">
          {{#each this.pixAuthenticationProviderItems as |item|}}
            <div class="user-account-panel__item">
              <dt class="user-account-panel-item__label">{{t item.labelKey}}</dt>
              <dd class="user-account-panel-item__value" aria-hidden={{if item.isSecret "true"}}>
                {{item.value}}
              </dd>
              {{#if item.action}}
                <dd class="user-account-panel-item__action">
                  <PixButton @variant="secondary" @size="small" @triggerAction={{item.action.handler}}>
                    {{t item.action.labelKey}}
                  </PixButton>
                </dd>
              {{/if}}
              {{#if item.noticeKey}}
                <dd class="user-account-panel-item__notice">
                  <PixNotificationAlert @type="success" @withIcon={{true}}>
                    {{t item.noticeKey}}
                  </PixNotificationAlert>
                </dd>
              {{/if}}
            </div>
          {{/each}}
        </dl>

        {{#if @showEmailUpdatedMessage}}
          <PixNotificationAlert @type="success" @withIcon={{true}} class="user-account-panel__success-message">
            {{t "pages.user-account.email-verification.update-successful"}}
          </PixNotificationAlert>
        {{/if}}

        {{#if @showPasswordUpdatedMessage}}
          <PixNotificationAlert @type="success" @withIcon={{true}} class="user-account-panel__success-message">
            {{t "pages.user-account.update-password.update-successful"}}
          </PixNotificationAlert>
        {{/if}}
      </section>
    {{/if}}

    {{#if this.otherAuthenticationMethodItems.length}}
      <section class="user-account-panel" aria-labelledby="other-connection-methods-title">
        <h2 class="user-account-panel__title" id="other-connection-methods-title">
          {{t "pages.user-account.connexion-methods.other-methods-title"}}
        </h2>

        <dl class="user-account-panel__list">
          {{#each this.otherAuthenticationMethodItems as |item|}}
            <div class="user-account-panel__item">
              <dt class="user-account-panel-item__label">{{t item.labelKey}}</dt>
              <dd class="user-account-panel-item__value">
                {{t item.valueKey identityProviderOrganizationName=item.valueParams.identityProviderOrganizationName}}
              </dd>
            </div>
          {{/each}}
        </dl>
      </section>
    {{/if}}
  </template>
}
