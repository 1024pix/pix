import { pageTitle } from 'ember-page-title';

import Nav from './nav';

<template>
  {{pageTitle "Administration"}}
  <div class="page">
    <header>
      <h1>Administration</h1>
    </header>

    <div class="page-body">
      <Nav />
      {{yield}}
    </div>
  </div>
</template>
