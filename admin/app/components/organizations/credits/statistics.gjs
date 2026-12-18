import { PixIndicatorCard } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';

<template>
  <section class="statistics statistics--spaced">
    <PixIndicatorCard
      @title={{t "components.organizations.credits.statistics.available.title"}}
      @color="success"
      @iconName="ticket"
    >
      {{@creditsStatistics.available}}
      <span class="statistics__total">{{t
          "components.organizations.credits.statistics.available.value"
          count=@creditsStatistics.available
          total=@creditsStatistics.total
        }}</span>
    </PixIndicatorCard>
    <PixIndicatorCard
      @title={{t "components.organizations.credits.statistics.consumed.title"}}
      @color="warning"
      @iconName="ticket"
    >
      {{@creditsStatistics.consumed}}
      <span class="statistics__total">{{t
          "components.organizations.credits.statistics.consumed.value"
          count=@creditsStatistics.consumed
          total=@creditsStatistics.total
        }}</span>
    </PixIndicatorCard>
  </section>
</template>
