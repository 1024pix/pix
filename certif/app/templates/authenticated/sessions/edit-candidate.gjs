import CandidateCreationForm from 'pix-certif/components/sessions/session-details/enrolled-candidates/candidate-creation-form';

<template>
  <CandidateCreationForm
    @sessionId={{@model.sessionId}}
    @countries={{@model.countries}}
    @saveCandidate={{@controller.updateCertificationCandidate}}
    @candidate={{@model.candidate}}
  />
</template>
