import { LinkTo } from '@ember/routing';
import t from 'ember-intl/helpers/t';
<template>
  <div class="background-banner-wrapper">
    <div class="background-banner"></div>
    <div class="rounded-panel rounded-panel--strong rounded-panel--over-background-banner">
      <div class="course-error-page__start__image__container">
        <div class="course-error-page__pix-logo">
          <img class="course-error-page__image" src="/images/pix-logo.svg" alt="{{t 'navigation.pix'}}" />
        </div>
      </div>
      <div class="course-error-page__error-text">
        <h1 class="course-error-page__error-text title">{{t "pages.course.errors.not-accessible"}}</h1>
        <LinkTo @route="authenticated" class="button button--extra-big button--link course-error-page__error-button">
          {{t "navigation.back-to-profile"}}
        </LinkTo>
      </div>
    </div>
  </div>
</template>
