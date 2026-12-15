import { PixNotificationAlert } from '@1024pix/nebulix-ember';
import t from 'ember-intl/helpers/t';
import FocusIcon from 'mon-pix/components/challenge/mode/focus-icon';

<template>
  <div aria-live="assertive" class="focus-alert-banner">
    {{#if @isAboutToFocusOut}}
      <PixNotificationAlert @type="warning">
        <FocusIcon />
        <span>
          {{t "components.challenge.focus-out-alert-banner.message"}}
        </span>
      </PixNotificationAlert>
    {{/if}}
  </div>
</template>
