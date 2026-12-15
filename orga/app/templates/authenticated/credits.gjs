import t from 'ember-intl/helpers/t';
import pageTitle from 'ember-page-title/helpers/page-title';
import CreditInfo from 'pix-orga/components/credits/credit-info';
import CreditsLotTable from 'pix-orga/components/credits/credits-lot-table.gjs';
import Statistics from 'pix-orga/components/credits/statistics';
import Title from 'pix-orga/components/credits/title';
import PlacesLotTable from 'pix-orga/components/places/places-lot-table';
<template>
  {{pageTitle (t "pages.credits.title")}}
  <Title />
  <CreditInfo />
  <Statistics @creditsLots={{@model.creditsLots}} />
  <CreditsLotTable @creditsLots={{@model.creditsLots}} />
  {{#if @model.placesLots.length}}
    <PlacesLotTable @placesLots={{@model.placesLots}} />
  {{/if}}
</template>
