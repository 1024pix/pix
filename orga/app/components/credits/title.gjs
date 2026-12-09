import { formatDate, t } from 'ember-intl';

import PageTitle from '../ui/page-title';

function today() {
  return new Date();
}

<template>
  <PageTitle @spaceBetweenTools={{true}} @displayNotificationAlert={{true}}>
    <:title>
      {{t "pages.credits.title"}}
    </:title>
    <:tools>
      <span class="credits-header-date">{{t "pages.credits.before-date"}}
        {{formatDate (today) format="LLL"}}</span>
    </:tools>
  </PageTitle>
</template>
