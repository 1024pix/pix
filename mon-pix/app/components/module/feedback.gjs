import { PixButton, PixIcon } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import autofocus from 'mon-pix/modifiers/autofocus';

import { htmlUnsafe } from '../../helpers/html-unsafe';
import ModulixIssueReportBlock from './issue-report/issue-report-block';

export default class ModulixFeedback extends Component {
  @service modulixPreviewMode;

  get shouldFocus() {
    return !this.modulixPreviewMode.isEnabled && !this.args.preventFocus;
  }

  get type() {
    if (this.args.answerIsValid === undefined) {
      return 'info';
    }
    return this.args.answerIsValid ? 'success' : 'error';
  }

  get icon() {
    if (this.type === 'info') {
      return null;
    }

    return this.type === 'error' ? 'cancel' : 'checkCircle';
  }

  <template>
    <div class="feedback feedback--{{this.type}}" role="status" tabindex="-1" {{autofocus this.shouldFocus}}>
      <div class="feedback__content {{if @shouldDisplayRetryButton 'feedback__content--with-retry-button'}}">
        {{#if @feedback.state}}
          <span class="feedback-content__state">
            {{#if this.icon}}
              <PixIcon
                @name={{this.icon}}
                @plainIcon={{true}}
                @ariaHidden={{true}}
                class="feedback-content__state-icon"
              />
            {{/if}}
            <p>{{htmlUnsafe @feedback.state}}</p>
          </span>
        {{/if}}
        {{htmlUnsafe @feedback.diagnosis}}
      </div>
      <div class="feedback__buttons">
        {{#if @reportInfo}}
          <ModulixIssueReportBlock @reportInfo={{@reportInfo}} />
        {{/if}}
        {{#if @shouldDisplayRetryButton}}
          <PixButton
            class="feedback-buttons__retry"
            @variant="tertiary"
            @triggerAction={{@retry}}
            @iconBefore="refresh"
          >
            {{t "pages.modulix.buttons.activity.retry"}}
          </PixButton>
        {{/if}}
      </div>
    </div>
  </template>
}
