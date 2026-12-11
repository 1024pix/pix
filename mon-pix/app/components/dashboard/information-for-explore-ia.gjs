import { PixIconButton } from '@1024pix/nebulix-ember';
import { concat } from '@ember/helper';
import { action } from '@ember/object';
import { guidFor } from '@ember/object/internals';
import { service } from '@ember/service';
import { htmlSafe } from '@ember/template';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import { modifier } from 'ember-modifier';

import CombinedCourseOverviewCard from './combined-course-overview-card.gjs';

export const COMBINED_COURSE_CAROUSEL_LIST = 'explore-ia-combined-course-carousel-list';

let initialPageFirstCardIndex;

export default class InformationForExploreIa extends Component {
  constructor() {
    super(...arguments);
    initialPageFirstCardIndex = this.args.courses.focusedCardIndex;
  }

  @service intl;
  @service media;

  @tracked spacerWidth = null;

  @tracked currentPageFirstCardIndex = initialPageFirstCardIndex;

  titleId = `combined-course-carousel-${guidFor(this)}`;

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
    if (this.media.isDesktop) {
      return 3;
    } else if (this.media.isTablet) {
      return 2;
    } else {
      return 1;
    }
  }

  get areNavigationButtonsVisible() {
    return this.args.courses.cards.length > this.numberOfCardsPerPage;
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
    return this.currentPageFirstCardIndex + this.numberOfCardsPerPage >= this.args.courses.cards.length;
  }

  get paginationAnnouncement() {
    const total = this.args.courses.cards.length;
    const from = this.currentPageFirstCardIndex + 1;
    const to = Math.min(this.currentPageFirstCardIndex + this.numberOfCardsPerPage, total);

    return this.intl.t('pages.skill-review.recommended-engine.cards.pagination-announcement', {
      from,
      to,
      total,
    });
  }

  @action
  slideAriaLabel(index) {
    return this.intl.t('pages.skill-review.recommended-engine.cards.slide-aria-label', {
      position: index + 1,
      total: this.args.courses.cards.length,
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
    this.args.onNavigationButtonClick('previous');
    this.goToCardIndex(Math.max(this.currentPageFirstCardIndex - this.numberOfCardsPerPage, 0));
  }

  @action
  scrollToNextTrainings() {
    this.args.onNavigationButtonClick('next');
    this.goToCardIndex(
      Math.min(this.currentPageFirstCardIndex + this.numberOfCardsPerPage, this.args.courses.cards.length - 1),
    );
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

    const [firstCard] = this.listedCards;
    this.spacerWidth = Math.max(0, this.list.clientWidth - firstCard.offsetWidth);
  }

  <template>
    <section
      id={{COMBINED_COURSE_CAROUSEL_LIST}}
      tabindex="-1"
      class="results-recommendation-engine-training"
      aria-labelledby={{this.titleId}}
      aria-roledescription={{if this.areNavigationButtonsVisible "carrousel"}}
    >
      <div class="results-recommendation-engine-training__header">
        {{#if this.areNavigationButtonsVisible}}
          <div class="results-recommendation-engine-training__navigation">
            <PixIconButton
              aria-controls={{COMBINED_COURSE_CAROUSEL_LIST}}
              @ariaLabel={{t "pages.skill-review.recommended-engine.cards.previous-button-aria-label"}}
              @variant="secondary"
              @iconName="chevronLeft"
              @isDisabled={{this.isPreviousButtonDisabled}}
              @triggerAction={{this.scrollToPreviousTrainings}}
            />
            <PixIconButton
              aria-controls={{COMBINED_COURSE_CAROUSEL_LIST}}
              @ariaLabel={{t "pages.skill-review.recommended-engine.cards.next-button-aria-label"}}
              @variant="secondary"
              @iconName="chevronRight"
              @isDisabled={{this.isNextButtonDisabled}}
              @triggerAction={{this.scrollToNextTrainings}}
            />
          </div>
          <p class="sr-only" aria-live="polite">{{this.paginationAnnouncement}}</p>
        {{/if}}
      </div>

      <ul
        id="results-recommendation-engine-training-list"
        class="results-recommendation-engine-training__list"
        aria-live="{{if this.areNavigationButtonsVisible 'polite'}}"
        {{this.registerList}}
      >
        {{#each @courses.cards as |course index|}}
          <li
            class="results-recommendation-engine-training-list__item
              {{if (this.isCardDisabled index) 'results-recommendation-engine-training-list__item--disabled'}}"
            aria-hidden="{{this.isCardDisabled index}}"
          >
            <div
              role={{if this.areNavigationButtonsVisible "group"}}
              aria-roledescription={{if this.areNavigationButtonsVisible "slide"}}
              id={{concat "explore-ia-combined-course-carousel-list-item" index}}
              aria-label={{if this.areNavigationButtonsVisible (this.slideAriaLabel index)}}
            ><CombinedCourseOverviewCard
                @card={{course}}
                @onCardClick={{@onCardClick}}
                @disabled={{this.isCardDisabled index}}
              /></div>
          </li>
        {{/each}}
        {{#if this.areNavigationButtonsVisible}}
          <li
            class="results-recommendation-engine-training__list-spacer"
            aria-hidden="true"
            style={{this.spacerStyle}}
          ></li>
        {{/if}}
      </ul>
    </section>
  </template>
}
