import CertificationStarter from '../certification-starter';
import CompanionBlocker from '../companion/blocker';

<template>
  <CompanionBlocker>
    <div class="certification-start-page">
      <CertificationStarter @model={{@model}} />
    </div>
  </CompanionBlocker>
</template>
