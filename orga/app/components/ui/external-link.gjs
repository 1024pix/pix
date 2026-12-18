import { PixIcon } from '@1024pix/nebulix-ember';

<template>
  <a class="external-link" href={{@link}} target="_blank" rel="noopener noreferrer" ...attributes>{{@label}}<PixIcon
      @name="openNew"
      class="external-link__icon"
      @ariaHidden={{true}}
    /></a>
</template>
