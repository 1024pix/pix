import { PixButton } from '@1024pix/nebulix-ember';
import t from 'ember-intl/helpers/t';
import autofocus from 'mon-pix/modifiers/autofocus';

<template>
  <div class="focused-certification-challenge-instructions">
    <img src="/images/icone-pix-focus-rounded.svg" alt class="focused-certification-challenge-instructions__image" />

    <h1 class="focused-certification-challenge-instructions__title" tabindex="-1" {{autofocus}}>
      {{t "pages.focused-certification-challenge-instructions.title"}}
    </h1>

    <p class="focused-certification-challenge-instructions__description">
      {{t "pages.focused-certification-challenge-instructions.description"}}
    </p>

    <PixButton
      @triggerAction={{@hasUserConfirmedWarning}}
      class="focused-certification-challenge-instructions__confirmation-button"
      @variant="success"
    >
      {{t "pages.focused-certification-challenge-instructions.action"}}
    </PixButton>
  </div>
</template>
