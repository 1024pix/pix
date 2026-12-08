import { pageTitle } from 'ember-page-title';
import CandidateForm from 'pix-certif/components/sessions/session-details/enrolled-candidates/candidate-form';

<template>
  {{pageTitle @controller.pageTitle}}
  <CandidateForm
    @sessionId={{@model.sessionId}}
    @countries={{@model.countries}}
    @saveCandidate={{@controller.updateCertificationCandidate}}
    @candidate={{@model.candidate}}
  />
</template>
