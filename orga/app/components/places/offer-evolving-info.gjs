import { PixBlock } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';
import ExternalLink from 'pix-orga/components/ui/external-link';

<template>
  <PixBlock @variant="orga" class="offer-evolving-info">
    <h2 class="offer-evolving-info__title">
      {{t "pages.places.offer-evolving-info.title"}}

    </h2>
    <p>{{t "pages.places.offer-evolving-info.description"}}
      <ExternalLink
        @label={{t "pages.places.offer-evolving-info.link-label"}}
        @link={{t "pages.places.offer-evolving-info.link"}}
      />
    </p>
  </PixBlock>
</template>
