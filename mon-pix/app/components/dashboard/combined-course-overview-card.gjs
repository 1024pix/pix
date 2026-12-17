import { PixBlock, PixButton, PixTag } from '@1024pix/nebulix-ember';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { CombinedCourseStatuses } from 'mon-pix/models/combined-course';

import Duration from '../combined-course/duration';

export default class CombinedCourseOverviewCard extends Component {
  @service intl;
  @service locale;
  @service media;
  @service router;

  @action
  goToCombinedCourse() {
    this.router.transitionTo('combined-courses.combined-course.entry-point', this.args.card.code);
  }

  get statuses() {
    if (this.args.card.status === CombinedCourseStatuses.NOT_STARTED) {
      return {
        ctaText: this.intl.t('pages.dashboard.explore-ia-dashboard.cta.start'),
        statusText: this.intl.t('pages.dashboard.explore-ia-dashboard.status.not-started'),
        tagColor: 'primary',
      };
    } else if (this.args.card.status === CombinedCourseStatuses.STARTED) {
      return {
        ctaText: this.intl.t('pages.dashboard.explore-ia-dashboard.cta.resume'),
        statusText: this.intl.t('pages.dashboard.explore-ia-dashboard.status.started'),
        tagColor: 'secondary',
      };
    } else {
      return {
        ctaText: this.intl.t('pages.dashboard.explore-ia-dashboard.cta.completed'),
        statusText: this.intl.t('pages.dashboard.explore-ia-dashboard.status.completed'),
        tagColor: 'success',
      };
    }
  }

  <template>
    <PixBlock class="explore-ia-carousel-card">
      <div class="explore-ia-carousel-card__header">
        <img src={{@card.icon}} alt="" />
        <h3>{{@card.title}}</h3>
      </div>
      <div class="explore-ia-carousel-card__body">
        <div class="explore-ia-carousel-card__body--indicators">
          <PixTag @variant={{this.statuses.tagColor}}>{{this.statuses.statusText}}</PixTag>
          {{#if @card.durationSpan}}
            <Duration @duration={{@card.durationSpan}} @isCustomDurationFormat={{true}} />
          {{/if}}
        </div>
        <PixButton
          class="explore-ia-carousel-card__body--cta"
          @variant="tertiary"
          @triggerAction={{this.goToCombinedCourse}}
        >{{this.statuses.ctaText}}</PixButton>
      </div>
    </PixBlock>
  </template>
}
