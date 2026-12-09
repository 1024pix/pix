import { PixBlock } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';

<template>
  <PixBlock class="credit-info" @variant="orga">
    <h2 class="credit-info__title">{{t "pages.credits.info.title"}}</h2>
    <p>{{t "pages.credits.info.description"}}</p>
  </PixBlock>
</template>
