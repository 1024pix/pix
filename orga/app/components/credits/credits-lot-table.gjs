import { PixTable, PixTableColumn, PixTag } from '@1024pix/nebulix-ember';
import { formatDate, formatNumber, t } from 'ember-intl';
import { eq } from 'ember-truth-helpers';

import { STATUSES } from '../../models/organization-credits-lot';
import EmptyState from '../ui/empty-state';

<template>
  {{#if @creditsLots.length}}
    <h2 class="credits-lot-table_title">{{t "pages.credits.credits-lots.table.title"}}</h2>

    <PixTable
      @variant="orga"
      @caption={{t "pages.credits.credits-lots.table.caption"}}
      @data={{@creditsLots}}
      class="table"
    >
      <:columns as |creditsLot context|>
        <PixTableColumn @context={{context}} @type="number">
          <:header>
            {{t "pages.credits.credits-lots.table.headers.count"}}
          </:header>
          <:cell>
            {{formatNumber creditsLot.count}}
          </:cell>
        </PixTableColumn>

        <PixTableColumn @context={{context}}>
          <:header>
            {{t "pages.credits.credits-lots.table.headers.activation-date"}}
          </:header>
          <:cell>
            {{formatDate creditsLot.activationDate}}
          </:cell>
        </PixTableColumn>

        <PixTableColumn @context={{context}}>
          <:header>
            {{t "pages.credits.credits-lots.table.headers.expiration-date"}}
          </:header>
          <:cell>
            {{formatDate creditsLot.expirationDate}}
          </:cell>
        </PixTableColumn>

        <PixTableColumn @context={{context}} @type="number">
          <:header>
            {{t "pages.credits.credits-lots.table.headers.reference"}}
          </:header>
          <:cell>
            {{creditsLot.reference}}
          </:cell>
        </PixTableColumn>

        <PixTableColumn @context={{context}} @type="tag">
          <:header>
            {{t "pages.credits.credits-lots.table.headers.status"}}
          </:header>
          <:cell>
            {{#if (eq creditsLot.status STATUSES.PENDING)}}
              <PixTag @color="tertiary">{{t "pages.credits.credits-lots.statuses.pending"}}</PixTag>
            {{else if (eq creditsLot.status STATUSES.ACTIVE)}}
              <PixTag @color="success">{{t "pages.credits.credits-lots.statuses.active"}}</PixTag>
            {{else}}
              <PixTag @color="neutral">{{t "pages.credits.credits-lots.statuses.expired"}}</PixTag>
            {{/if}}
          </:cell>
        </PixTableColumn>
      </:columns>
    </PixTable>

  {{else}}
    <div class="credits-lot-table_empty-state">
      <EmptyState @infoText={{t "pages.credits.credits-lots.table.empty-state"}} />
    </div>
  {{/if}}
</template>
