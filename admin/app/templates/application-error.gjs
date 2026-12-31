import { PixBlock } from '@1024pix/nebulix-ember';
import t from 'ember-intl/helpers/t';
import pageTitle from 'ember-page-title/helpers/page-title';

<template>
  {{pageTitle (t "common.pix-admin") separator=" | "}}
  {{pageTitle (t "pages.application-error.page-title")}}

  <div class="application-error-page">
    <header class="application-error-page__header">
      <img class="application-error-page__logo" src="/admin-logo.svg" alt={{t "common.pix-admin"}} />
    </header>

    <main>
      <PixBlock @variant="admin" class="application-error-page__content">
        <h1 class="application-error-page-content__title">{{t "pages.application-error.title"}}</h1>

        <img class="application-error-page-content__illustration" src="/images/error-illustration.svg" alt="" />
        <p>{{t "pages.application-error.message"}}</p>
        <p>{{t "pages.application-error.try-again-later"}}</p>
      </PixBlock>
    </main>
  </div>
</template>
