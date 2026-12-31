import pageTitle from 'ember-page-title/helpers/page-title';
import ScorecardDetails from 'mon-pix/components/scorecard-details';
<template>
  {{pageTitle @model.name}}

  <div class="competence-details global-page-container">
    <ScorecardDetails @scorecard={{@model}} />
  </div>
</template>
