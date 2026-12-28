import { t } from 'ember-intl';

import GlobalLevelGauge from './global-level-gauge';

<template>
  <div class="certification-score-information">
    <p>{{t "pages.certificate.certification-value.paragraphs.1"}}</p>
    <p>{{t "pages.certificate.certification-value.paragraphs.2"}}</p>
    <p class="certification-score-information--bold">{{t "pages.certificate.certification-value.paragraphs.3"}}</p>
  </div>

  <div class="hide-on-mobile">
    <GlobalLevelGauge @certificate={{@certificate}} />
  </div>
</template>
