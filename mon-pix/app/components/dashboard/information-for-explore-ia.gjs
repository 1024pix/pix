import { PixBlock, PixButton, PixIcon, PixIconButton } from '@1024pix/nebulix-ember';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { htmlSafe } from '@ember/template';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import { modifier } from 'ember-modifier';
import { CombinedCourseStatuses } from 'mon-pix/models/combined-course.js';

import CombinedCourseOverviewCard from './combined-course-overview-card.gjs';

export const COMBINED_COURSE_CAROUSEL_LIST = 'explore-ia-combined-course-carousel-list';

let initialPageFirstCardIndex;

export default class InformationForExploreIa extends Component {
  constructor() {
    super(...arguments);
    initialPageFirstCardIndex = this.args.courses?.focusedCardIndex ?? 0;
  }

  @service intl;
  @service media;

  @tracked spacerWidth = null;

  @tracked currentPageFirstCardIndex = initialPageFirstCardIndex;

  list = null;

  registerList = modifier((element) => {
    this.list = element;
    this.updateSpacerWidth();

    const resizeObserver = new ResizeObserver(this.resyncScrollPosition);
    resizeObserver.observe(element, { box: 'content-box' });

    return () => {
      resizeObserver.disconnect();
    };
  });

  get numberOfCardsPerPage() {
    if (this.media.isMobile) {
      return 1;
    } else {
      return 2;
    }
  }

  get areNavigationButtonsVisible() {
    return this.args.courses?.cards?.length > this.numberOfCardsPerPage;
  }

  get listedCards() {
    return this.list.children;
  }

  get spacerStyle() {
    return this.spacerWidth === null ? null : htmlSafe(`width: ${this.spacerWidth}px`);
  }

  get isPreviousButtonDisabled() {
    return this.currentPageFirstCardIndex === 0;
  }

  get isNextButtonDisabled() {
    return this.currentPageFirstCardIndex + this.numberOfCardsPerPage >= this.args.courses?.cards?.length;
  }

  get paginationAnnouncement() {
    const total = this.args.courses?.cards?.length;
    const from = this.currentPageFirstCardIndex + 1;
    const to = Math.min(this.currentPageFirstCardIndex + this.numberOfCardsPerPage, total);

    return this.intl.t('pages.dashboard.explore-ia-dashboard.pagination-announcement', {
      from,
      to,
      total,
    });
  }

  @action
  slideAriaLabel(index) {
    return this.intl.t('pages.dashboard.explore-ia-dashboard.slide-aria-label', {
      position: index + 1,
      total: this.args.courses?.cards?.length,
    });
  }

  get scrollBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  }

  @action
  isCardDisabled(index) {
    const lastCardFocusable = this.currentPageFirstCardIndex + this.numberOfCardsPerPage;
    const isFocusable = index >= this.currentPageFirstCardIndex && index < lastCardFocusable;
    return !isFocusable;
  }

  @action
  scrollToPreviousTrainings() {
    this.goToCardIndex(Math.max(this.currentPageFirstCardIndex - 1, 0));
  }

  @action
  scrollToNextTrainings() {
    this.goToCardIndex(Math.min(this.currentPageFirstCardIndex + 1, this.args.courses?.cards?.length - 1));
  }

  @action
  resyncScrollPosition() {
    if (!this.areNavigationButtonsVisible) return;

    this.updateSpacerWidth();
    this.goToCardIndex(this.currentPageFirstCardIndex, 'instant');
  }

  goToCardIndex(index, behavior = this.scrollBehavior) {
    this.currentPageFirstCardIndex = index;
    const targetCard = this.listedCards[index];
    this.list.scrollTo({ left: targetCard.offsetLeft, behavior });
  }

  updateSpacerWidth() {
    if (!this.areNavigationButtonsVisible || getComputedStyle(this.list).overflowX !== 'hidden') {
      this.spacerWidth = null;
      return;
    }

    this.spacerWidth = Math.max(0, this.list.clientWidth);
  }

  get coursesTotal() {
    return this.args.courses?.cards?.length;
  }

  get completedCoursesCount() {
    return this.args.courses?.cards?.filter((card) => card.status === CombinedCourseStatuses.COMPLETED).length;
  }

  <template>
    <PixBlock class="explore-ia-hero">
      <div class="explore-ia-hero__content">
        <div class="explore-ia-hero__content--text">
          <h2>{{t "pages.dashboard.explore-ia-dashboard.banner.title"}}</h2>
          <p>{{t "pages.dashboard.explore-ia-dashboard.banner.description"}}</p>
        </div>
        <div aria-hidden="true" class="explore-ia-progress">
          <svg viewBox="-46 -46 92 60" fill="none" stroke-width="9" stroke-linecap="round" aria-hidden="true">
            <path stroke="#fff" d="M-40 9a41 41 0 1 1 80 0" />
            {{#if this.completedCoursesCount}}
              <path
                stroke="#291A5D"
                d="M-40 9a41 41 0 1 1 80 0"
                pathLength={{this.coursesTotal}}
                stroke-dasharray="{{this.completedCoursesCount}} {{this.coursesTotal}}"
              />
            {{/if}}
          </svg>
          <p class="explore-ia-progress__count">
            <b>
              {{t
                "pages.dashboard.explore-ia-dashboard.gauge.counter"
                completedCoursesCount=this.completedCoursesCount
                coursesTotal=this.coursesTotal
              }}
            </b>
            <p class="explore-ia-progress__gauge-label">{{t
                "pages.dashboard.explore-ia-dashboard.gauge.competences"
              }}</p>
          </p>
        </div>
      </div>
      <a href="https://ia.pix.fr" target="_blank">
        <PixButton @variant="tertiary-white">
          {{t "pages.dashboard.explore-ia-dashboard.banner.link-text"}}
          <PixIcon @name="arrowRight" />
        </PixButton>
      </a>
    </PixBlock>
    <section
      id={{COMBINED_COURSE_CAROUSEL_LIST}}
      tabindex="-1"
      class="explore-ia-carousel"
      aria-roledescription={{if this.areNavigationButtonsVisible "carrousel"}}
    >

      <div class="explore-ia-carousel__header">
        <div class="explore-ia-carousel__navigation">
          <h2>{{t "pages.dashboard.explore-ia-dashboard.carousel-title"}}</h2>
          {{#if this.areNavigationButtonsVisible}}
            <div>
              <PixIconButton
                aria-controls={{COMBINED_COURSE_CAROUSEL_LIST}}
                @ariaLabel={{t "pages.dashboard.explore-ia-dashboard.previous-button-aria-label"}}
                @variant="secondary"
                @iconName="chevronLeft"
                @isDisabled={{this.isPreviousButtonDisabled}}
                @triggerAction={{this.scrollToPreviousTrainings}}
              />
              <PixIconButton
                aria-controls={{COMBINED_COURSE_CAROUSEL_LIST}}
                @ariaLabel={{t "pages.dashboard.explore-ia-dashboard.next-button-aria-label"}}
                @variant="secondary"
                @iconName="chevronRight"
                @isDisabled={{this.isNextButtonDisabled}}
                @triggerAction={{this.scrollToNextTrainings}}
              />
            </div>
            <p class="sr-only" aria-live="polite">{{this.paginationAnnouncement}}</p>
          {{/if}}
        </div>
      </div>

      <ul
        class="explore-ia-carousel__list"
        aria-live="{{if this.areNavigationButtonsVisible 'polite'}}"
        {{this.registerList}}
      >
        {{#each @courses.cards as |course index|}}
          <li
            class="explore-ia-carousel-list__item
              {{if (this.isCardDisabled index) 'explore-ia-carousel-list__item--disabled'}}"
            aria-hidden="{{this.isCardDisabled index}}"
          >
            <div
              role={{if this.areNavigationButtonsVisible "group"}}
              aria-roledescription={{if this.areNavigationButtonsVisible "slide"}}
              aria-label={{if this.areNavigationButtonsVisible (this.slideAriaLabel index)}}
            ><CombinedCourseOverviewCard
                @card={{course}}
                @onCardClick={{@onCardClick}}
                @disabled={{this.isCardDisabled index}}
              /></div>
          </li>
        {{/each}}
        {{#if this.areNavigationButtonsVisible}}
          <li class="explore-ia-carousel__list-spacer" aria-hidden="true" style={{this.spacerStyle}}></li>
        {{/if}}
      </ul>
    </section>
  </template>
}
