import t from 'ember-intl/helpers/t';
import pageTitle from 'ember-page-title/helpers/page-title';
import UserAccountNavigation from 'mon-pix/components/user-account/user-account-navigation';
<template>
  {{pageTitle (t "pages.user-account.title")}}
  <div class="main user-account global-page-container">
    <h1 class="user-account__title">{{t "pages.user-account.title"}}</h1>

    <div class="user-account__container">
      <UserAccountNavigation
        @class="user-account__navigation"
        @canSelfDeleteAccount={{@model.accountInfo.canSelfDeleteAccount}}
      />

      <section class="user-account__section">
        {{outlet}}
      </section>
    </div>
  </div>
</template>
