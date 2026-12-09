import t from 'ember-intl/helpers/t';
import pageTitle from 'ember-page-title/helpers/page-title';
import CreditInfo from 'pix-orga/components/credits/credit-info';
import Title from 'pix-orga/components/credits/title';
<template>
  {{pageTitle (t "pages.credits.title")}}
  <Title />
  <CreditInfo />
</template>
