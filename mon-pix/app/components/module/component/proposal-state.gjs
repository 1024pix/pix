import { t } from 'ember-intl';
import { eq } from 'ember-truth-helpers';

<template>
  {{#if (eq @state "success")}}
    <span class="sr-only">{{t "pages.comparison-window.results.a11y.good-proposal"}}</span>
  {{else if (eq @state "error")}}
    <span class="sr-only">{{t "pages.comparison-window.results.a11y.bad-proposal"}}</span>
  {{/if}}
</template>
