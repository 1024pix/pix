import { pageTitle } from 'ember-page-title';

const title = "Bandeau d'annonce Orga";

<template>
  {{pageTitle title}}
  <div class="page">
    <header>
      <h1>{{title}}</h1>
    </header>
    <div class="page-body">
      {{outlet}}
    </div>
  </div>
</template>
