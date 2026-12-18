import { PixBlock } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';
import ExternalLink from 'pix-orga/components/ui/external-link';

<template>
  <PixBlock class="credit-info" @variant="orga">
    <h2 class="credit-info__title">{{t "pages.credits.info.title"}}</h2>
    <p>{{t "pages.credits.info.description"}}
      <ExternalLink @label={{t "pages.credits.info.link-label"}} @link={{t "pages.credits.info.link"}} /></p>
  </PixBlock>
</template>
