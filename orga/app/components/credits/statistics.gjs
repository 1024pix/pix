import { PixIndicatorCard } from '@1024pix/nebulix-ember';
import { formatNumber, t } from 'ember-intl';
import { STATUSES } from 'pix-orga/models/organization-credits-lot';

<template>
  {{#let
    (_sumOfActive @creditsLots "count")
    (_sumOfActive @creditsLots "availableCount")
    (_sumOfActive @creditsLots "consumedCount")
    as |total available consumed|
  }}
    <section class="credits-statistics">
      <PixIndicatorCard @title={{t "pages.credits.statistics.available.title"}} @color="success" @iconName="ticket">
        {{formatNumber available}}
        <span class="credits-statistics__total">
          {{t "pages.credits.statistics.available.value" count=available total=total}}
        </span>
      </PixIndicatorCard>
      <PixIndicatorCard @title={{t "pages.credits.statistics.consumed.title"}} @color="warning" @iconName="ticket">
        {{formatNumber consumed}}
        <span class="credits-statistics__total">
          {{t "pages.credits.statistics.consumed.value" count=consumed total=total}}
        </span>
      </PixIndicatorCard>
    </section>
  {{/let}}
</template>

function _sumOfActive(creditsLots, field) {
  let sum = 0;
  for (const creditsLot of creditsLots) {
    if (creditsLot.status === STATUSES.ACTIVE) {
      sum += creditsLot[field];
    }
  }
  return sum;
}
