import t from 'ember-intl/helpers/t';
import pageTitle from 'ember-page-title/helpers/page-title';
import Title from 'pix-orga/components/credits/title';
<template>
  {{pageTitle (t "pages.credits.title")}}
  <Title />
</template>
