import { PixBlock, PixIcon } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';

<template>
  <PixBlock class="place-info" @variant="orga">
    <PixIcon @name="seat" class="place-info__illustration" role="none" />
    <div>
      <section class="place-info__description">
        <h2>{{t "cards.place-info.with-account.heading" htmlSafe=true}}</h2>
        <p> {{t "cards.place-info.with-account.message-main"}}</p>
      </section>

      {{#if @hasAnonymousSeat}}
        <section class="place-info__description">
          <h2>{{t "cards.place-info.without-account.heading" htmlSafe=true}}</h2>
          <p> {{t "cards.place-info.without-account.message-main"}}</p>
        </section>
      {{/if}}
    </div>
  </PixBlock>
</template>
