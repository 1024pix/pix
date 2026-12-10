import t from 'ember-intl/helpers/t';
import pageTitle from 'ember-page-title/helpers/page-title';
import CreditInfo from 'pix-orga/components/credits/credit-info';
import Statistics from 'pix-orga/components/credits/statistics';
import Title from 'pix-orga/components/credits/title';
<template>
  {{pageTitle (t "pages.credits.title")}}
  <Title />
  <CreditInfo />
  <Statistics @creditsLots={{@model}} />
</template>
