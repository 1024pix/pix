import { PixBlock } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';
import ExternalLink from 'pix-orga/components/ui/external-link';

<template>
  <PixBlock @variant="orga" class="offer-evolving-info">
    <h2 class="offer-evolving-info__title">
      {{t "pages.credits.info.title"}}

    </h2>
    <p>{{t "pages.credits.info.description"}}
      <ExternalLink @label={{t "pages.credits.info.link-label"}} @link={{t "pages.credits.info.link"}} />
    </p>
  </PixBlock>
</template>
