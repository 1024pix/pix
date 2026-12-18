import { PixIcon } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';

<template>
  <a class="external-link" href={{@link}} target="_blank" rel="noopener noreferrer" ...attributes>{{@label}}<PixIcon
      @name="openNew"
      class="external-link__icon"
      @title={{t "navigation.external-link-title"}}
    /></a>
</template>
