import { PixInput, PixTextarea } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import { eq } from 'ember-truth-helpers';
import FormattedSolution from 'mon-pix/components/solution-panel/formatted-solution';

import inc from '../../helpers/inc';

const classByResultValue = {
  ok: 'correction-qroc-box-answer--correct',
  ko: 'correction-qroc-box-answer--wrong',
  aband: 'correction-qroc-box-answer--aband',
  timeout: 'correction-qroc-box-answer--timeout',
};

export default class QrocSolutionPanel extends Component {
  @service intl;

  get inputClass() {
    if (this.args.answer.timeout === -1) {
      return classByResultValue.timeout;
    }

    return classByResultValue[this.args.answer.result] || '';
  }

  get isNotCorrectlyAnswered() {
    return this.args.answer.result !== 'ok';
  }

  get resultLabel() {
    if (this.args.answer.timeout === -1) {
      return this.intl.t('pages.comparison-window.results.a11y.timedout');
    }

    switch (this.args.answer.result) {
      case 'ok':
        return this.intl.t('pages.comparison-window.results.a11y.good-answer');
      case 'ko':
        return this.intl.t('pages.comparison-window.results.a11y.wrong-answer');
      default:
        return this.intl.t('pages.comparison-window.results.a11y.skipped-answer');
    }
  }

  get hasCorrection() {
    return this.args.solution || this.args.solutionToDisplay;
  }

  get answerToDisplay() {
    if (this.args.answer.timeout === -1) {
      return this.intl.t('common.answer-state.timedout');
    }

    const answer = this.args.answer.value;
    if (answer === '#ABAND#') {
      return this.intl.t('common.answer-state.aband');
    }

    return answer;
  }

  get understandableSolution() {
    if (this.args.solutionToDisplay) {
      return this.args.solutionToDisplay;
    }
    const solutionVariants = this.args.solution;
    if (!solutionVariants) {
      return '';
    }
    return solutionVariants.split('\n')[0];
  }

  <template>
    {{#if this.hasCorrection}}
      <div class="rounded-panel__row correction-qroc-box">
        {{#if @solution}}
          <div class="correction-qroc-box__answer">
            <span id="correction-qroc-result" class="sr-only">{{this.resultLabel}}</span>
            {{#if (eq @answer.challenge.format "paragraphe")}}
              <div class="correction-qroc-box-answer {{this.inputClass}}">
                <PixTextarea
                  class="correction-qroc-box-answer--paragraph"
                  @id="correction-qroc-box-answer__paragraphe"
                  rows="5"
                  @value={{this.answerToDisplay}}
                  aria-label={{t "pages.comparison-window.results.tips.your-answer"}}
                  aria-describedby="correction-qroc-result"
                  disabled
                />
              </div>
            {{else if (eq @answer.challenge.format "phrase")}}
              <div class="correction-qroc-box-answer {{this.inputClass}}">
                <PixInput
                  class="correction-qroc-box-answer--sentence"
                  @id="correction-qroc-box-answer--sentence"
                  @value="{{this.answerToDisplay}}"
                  aria-label={{t "pages.comparison-window.results.tips.your-answer"}}
                  aria-describedby="correction-qroc-result"
                  disabled
                />
              </div>
            {{else}}
              <div class="correction-qroc-box-answer {{this.inputClass}}">
                {{#if this.answerToDisplay.length}}
                  <PixInput
                    class="correction-qroc-box-answer--input"
                    @id="correction-qroc-box-answer"
                    size="{{inc this.answerToDisplay.length}}"
                    @value="{{this.answerToDisplay}}"
                    aria-label={{t "pages.comparison-window.results.tips.your-answer"}}
                    aria-describedby="correction-qroc-result"
                    disabled
                  />
                {{/if}}
              </div>
            {{/if}}
          </div>
        {{/if}}
        {{#if this.isNotCorrectlyAnswered}}
          {{#if this.understandableSolution}}
            <p class="comparison-window-solution">
              <span class="sr-only">{{t "pages.comparison-window.results.a11y.the-answer-was"}}</span>
              <FormattedSolution
                class="comparison-window-solution__text"
                @solutionToDisplay={{this.understandableSolution}}
              />
            </p>
          {{/if}}
        {{/if}}
      </div>
    {{/if}}
  </template>
}
