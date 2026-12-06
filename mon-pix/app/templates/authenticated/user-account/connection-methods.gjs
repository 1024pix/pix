import AddOrUpdateEmailWithValidation from '../../../components/user-account/add-or-update-email-with-validation';
import ConnectionMethodsPanel from '../../../components/user-account/connection-methods-panel';
import UpdatePasswordForm from '../../../components/user-account/update-password-form';

<template>
  <div class="user-account__connection-methods">
    {{#if @controller.isEmailEditionMode}}
      <AddOrUpdateEmailWithValidation
        @disableEmailEditionMode={{@controller.disableEmailEditionMode}}
        @displayEmailUpdateMessage={{@controller.displayEmailUpdateMessage}}
        @canAddEmailConnectionMethod={{@controller.canAddEmailConnectionMethod}}
      />
    {{else if @controller.isPasswordEditionMode}}
      <UpdatePasswordForm
        @disablePasswordEditionMode={{@controller.disablePasswordEditionMode}}
        @displayPasswordUpdatedMessage={{@controller.displayPasswordUpdatedMessage}}
      />
    {{else}}
      <ConnectionMethodsPanel
        @user={{@controller.model.user}}
        @authenticationMethods={{@controller.model.authenticationMethods}}
        @accountInfo={{@controller.model.accountInfo}}
        @showEmailUpdatedMessage={{@controller.showEmailUpdatedMessage}}
        @showPasswordUpdatedMessage={{@controller.showPasswordUpdatedMessage}}
        @onEnableEmailEditionMode={{@controller.enableEmailEditionMode}}
        @onEnablePasswordEditionMode={{@controller.enablePasswordEditionMode}}
      />
    {{/if}}
  </div>
</template>
