import { t } from 'ember-intl';
import autofocus from 'mon-pix/modifiers/autofocus';

<template>
  <div class="qab-card qab-score-card" tabindex="-1" {{autofocus}}>
    <div class="qab-card__container">
      <h4 class="qab-score-card__title">
        {{t "pages.modulix.qab.score.title"}}
      </h4>
      <p class="qab-score-card__subtitle">
        {{t "pages.modulix.qab.score.yourScore" score=@score total=@total}}
      </p>
    </div>
  </div>
</template>
