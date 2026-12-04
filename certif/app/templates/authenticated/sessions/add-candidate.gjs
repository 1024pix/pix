import pageTitle from 'ember-page-title/helpers/page-title';
import CandidateForm from 'pix-certif/components/sessions/session-details/enrolled-candidates/candidate-form';

<template>
  {{pageTitle @controller.pageTitle replace=true}}
  <CandidateForm
    @sessionId={{@model.session.id}}
    @countries={{@model.countries}}
    @saveCandidate={{@controller.addCertificationCandidate}}
  />
</template>
