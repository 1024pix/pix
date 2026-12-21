import { PixButton, PixButtonLink, PixTooltip } from '@1024pix/nebulix-ember';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import { and, eq } from 'ember-truth-helpers';
import Attestation from 'mon-pix/components/combined-course/attestation';
import CombinedCourseItemsList from 'mon-pix/components/combined-course/combined-course-items-list';
import Duration from 'mon-pix/components/combined-course/duration';
import MarkdownToHtml from 'mon-pix/components/markdown-to-html';
import { EVENT_NAMES } from 'mon-pix/constants/metrics-events';
import { CombinedCourseStatuses } from 'mon-pix/models/combined-course';

const CompletedText = <template>
  <div class="completed-text">
    <h2 class="completed-text__title">{{@title}}</h2>
    <p class="completed-text__description">{{t "pages.combined-courses.completed.description"}}</p>
  </div>
</template>;

const Header = <template>
  <header class="combined-course-header">
    <div class="combined-course-header__text">
      <h1>{{@combinedCourse.name}}</h1>

      {{#if (eq @combinedCourse.status CombinedCourseStatuses.COMPLETED)}}
        <div class="combined-course-header__completed">
          <span class="combined-course-header__completed--triangle" />
          <CompletedText @title={{@completedTextTitle}} />
          <img src="https://assets.pix.org/combined-courses/trophy.svg" alt="" role="presentation" />
        </div>
      {{/if}}

      <div class={{unless (eq @combinedCourse.status CombinedCourseStatuses.COMPLETED) "combined-course__description"}}>
        <MarkdownToHtml @markdown={{@combinedCourse.description}} @mustReplaceLinksFromMarkdown={{true}} />
      </div>

      {{#if (eq @combinedCourse.status CombinedCourseStatuses.NOT_STARTED)}}
        <PixButton @type="submit" @triggerAction={{@startQuestParticipation}} @loading-color="white" @size="large">{{t
            "pages.combined-courses.content.start-button"
          }}
        </PixButton>
      {{else if (eq @combinedCourse.status CombinedCourseStatuses.STARTED)}}
        <PixButton @type="submit" @triggerAction={{@goToNextItem}} @loading-color="white" @size="large">{{t
            "pages.combined-courses.content.resume-button"
          }}
        </PixButton>
      {{/if}}
      {{#unless (eq @combinedCourse.status CombinedCourseStatuses.COMPLETED)}}
        {{#if @combinedCourse.durationSpan}}
          <span class="combined-course-header__duration">
            <Duration @duration={{@combinedCourse.durationSpan}} @isCustomDurationFormat={{true}} />
          </span>
        {{/if}}
      {{/unless}}
      {{#if (and (eq @combinedCourse.status CombinedCourseStatuses.COMPLETED) @isSurveyEnabled)}}
        <PixTooltip @id="tooltip-satisfaction-survey" @position="right" @isInline={{true}}>
          <:triggerElement>
            <PixButtonLink
              @href={{@combinedCourse.surveyUrl}}
              target="_blank"
              rel="noopener noreferrer"
              @size="large"
              class="survey-button"
              onclick={{@onSurveyClick}}
            >{{t "pages.combined-courses.completed.survey-button"}}</PixButtonLink>
          </:triggerElement>
          <:tooltip>
            <span>{{t "pages.combined-courses.completed.survey-button-description"}}</span>
          </:tooltip>
        </PixTooltip>

      {{/if}}
    </div>
    {{#unless (eq @combinedCourse.status CombinedCourseStatuses.COMPLETED)}}
      <img alt="" role="presentation" src={{@combinedCourse.illustration}} width="320" />
    {{/unless}}
  </header>
</template>;

export default class CombinedCoursePresentation extends Component {
  @service currentUser;
  @service session;
  @service featureToggles;
  @service intl;
  @service store;
  @service router;
  @service pixMetrics;

  constructor() {
    super(...arguments);
    if (this.isCompleted) {
      this.pixMetrics.trackEvent(EVENT_NAMES.COMBINED_COURSE.END_DISPLAY, {
        combinedCourseCode: this.args.combinedCourse.code,
      });
    }
  }

  get isCompleted() {
    return this.args.combinedCourse.status === CombinedCourseStatuses.COMPLETED;
  }

  @action
  trackSurveyClick() {
    this.pixMetrics.trackEvent(EVENT_NAMES.COMBINED_COURSE.END_SURVEY_CLICK, {
      combinedCourseCode: this.args.combinedCourse.code,
    });
  }

  @action
  trackQuitClick() {
    if (this.isCompleted) {
      this.pixMetrics.trackEvent(EVENT_NAMES.COMBINED_COURSE.END_QUIT_CLICK, {
        combinedCourseCode: this.args.combinedCourse.code,
      });
    }
  }

  handleError(responseError) {
    const error = responseError.errors?.[0];
    if (error?.code === 'NO_CREDIT_AVAILABLE') {
      return this.router.replaceWith('combined-courses.generic-error');
    }
    throw responseError;
  }

  @action
  async startQuestParticipation() {
    try {
      const combinedCourseAdapter = this.store.adapterFor('combined-course');
      await combinedCourseAdapter.start(this.args.combinedCourse.code);
      this.goToNextItem();
    } catch (responseError) {
      this.handleError(responseError);
    }
  }

  @action
  goToNextItem() {
    const item = this.args.combinedCourse.nextCombinedCourseItem;
    this.router.transitionTo(item.route, ...item.models, {
      queryParams: { combinedCourseCode: item.combinedCourseCode },
    });
  }

  @action
  async goToItem(item) {
    if (this.args.combinedCourse.status === CombinedCourseStatuses.NOT_STARTED) {
      try {
        const combinedCourseAdapter = this.store.adapterFor('combined-course');
        await combinedCourseAdapter.start(this.args.combinedCourse.code);
      } catch (responseError) {
        return this.handleError(responseError);
      }
    }

    this.router.transitionTo(item.route, ...item.models, {
      queryParams: { combinedCourseCode: item.combinedCourseCode },
    });
  }

  get completedTextTitle() {
    return this.intl.t('pages.combined-courses.completed.title', { firstName: this.currentUser.user.firstName });
  }

  get isSurveyEnabled() {
    return this.featureToggles.featureToggles?.isSurveyEnabledForCombinedCourses && this.args.combinedCourse.surveyUrl;
  }

  <template>
    <main class="combined-course">
      <nav class="combined-course__exit">
        <PixButtonLink @variant="tertiary" @route="authenticated" @iconAfter="doorOpen" onclick={{this.trackQuitClick}}>
          {{t "common.actions.quit"}}
        </PixButtonLink>
      </nav>
      <article>
        <Header
          @combinedCourse={{@combinedCourse}}
          @startQuestParticipation={{this.startQuestParticipation}}
          @goToNextItem={{this.goToNextItem}}
          @isSurveyEnabled={{this.isSurveyEnabled}}
          @completedTextTitle={{this.completedTextTitle}}
          @onSurveyClick={{this.trackSurveyClick}}
        />
        {{#if (eq @combinedCourse.reward.type "attestations")}}
          <Attestation @attestation={{@combinedCourse.reward}} @combinedCourseCode={{@combinedCourse.code}} />
        {{/if}}
        <hr class="combined-course__divider" />
        <article class="combined-course__content">
          <CombinedCourseItemsList
            @combinedCourse={{@combinedCourse}}
            @onClick={{this.goToItem}}
            @shouldFocusSelectedItem={{false}}
            @shouldDisplayItemsCTA={{true}}
          />
        </article>
      </article>
    </main>
  </template>
}
