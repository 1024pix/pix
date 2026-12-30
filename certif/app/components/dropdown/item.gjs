import { on } from '@ember/modifier';

<template>
  <li class='dropdown__item dropdown__item--link' ...attributes>
    <button type='button' {{on 'click' @onClick}}>
      {{yield}}
    </button>
  </li>
</template>
