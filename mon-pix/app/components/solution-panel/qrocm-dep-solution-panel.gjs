import { PixInput, PixTextarea } from '@1024pix/nebulix-ember';
import { concat } from '@ember/helper';
import { service } from '@ember/service';
import { htmlSafe } from '@ember/template';
import Component from '@glimmer/component';
import t from 'ember-intl/helpers/t';
import eq from 'ember-truth-helpers/helpers/eq';
import { load } from 'js-yaml';
import MarkdownToHtml from 'mon-pix/components/markdown-to-html';
import FormattedSolution from 'mon-pix/components/solution-panel/formatted-solution';
import inc from 'mon-pix/helpers/inc';
import answersAsObject from 'mon-pix/utils/answers-as-object';
import labelsAsObject from 'mon-pix/utils/labels-as-object';
import nameProposalFields from 'mon-pix/utils/name-proposal-fields';
import proposalsAsBlocks from 'mon-pix/utils/proposals-as-blocks';

const SKIPPED_FLAG = '#ABAND#';
const CHALLENGE_OK_FLAG = 'ok';

export default class QrocmDepSolutionPanel extends Component {
  <template>
    <div class="qrocm-solution-panel qrocm-solution-panel--dep">
      <div class="rounded-panel__row correction-qrocm__text">
        {{#each this.blocks as |block|}}
          {{#if block.text}}
            <MarkdownToHtml
              id={{block.textId}}
              @markdown={{block.text}}
              @extensions="remove-paragraph-tags"
              class="correction-qrocm-text__label"
            />
          {{/if}}

          {{#if block.input}}
            {{#if block.resultLabel}}
              <span id="{{block.input}}-result" class="sr-only">{{block.resultLabel}}</span>
            {{/if}}
            {{#if (eq @challenge.format "paragraphe")}}
              <div class="correction-qrocm__answer {{block.inputClass}}">
                <PixTextarea
                  class="correction-qrocm-answer__input-paragraph"
                  rows="5"
                  @value="{{block.answer}}"
                  @id="{{block.input}}"
                  aria-label={{block.ariaLabel}}
                  aria-labelledby={{block.labelledBy}}
                  aria-describedby={{if block.resultLabel (concat block.input "-result")}}
                  disabled
                />
                {{#if block.solution}}
                  <p class="correction-qrocm__solution">
                    <span class="sr-only">{{t "pages.comparison-window.results.a11y.the-answer-was"}}</span>
                    <FormattedSolution class="correction-qrocm__solution-text" @solutionToDisplay={{block.solution}} />
                  </p>
                {{/if}}
              </div>
            {{else if (eq @challenge.format "phrase")}}
              <div class="correction-qrocm__answer {{block.inputClass}}">
                <PixInput
                  class="correction-qrocm-answer__input-sentence"
                  @value="{{block.answer}}"
                  @id="{{block.input}}"
                  aria-label={{block.ariaLabel}}
                  aria-labelledby={{block.labelledBy}}
                  aria-describedby={{if block.resultLabel (concat block.input "-result")}}
                  disabled
                />
                {{#if block.solution}}
                  <p class="correction-qrocm__solution">
                    <span class="sr-only">{{t "pages.comparison-window.results.a11y.the-answer-was"}}</span>
                    <FormattedSolution class="correction-qrocm__solution-text" @solutionToDisplay={{block.solution}} />
                  </p>
                {{/if}}
              </div>
            {{else}}
              <div class="correction-qrocm__answer correction-qrocm__answer--input {{block.inputClass}}">
                {{#if block.answer.length}}
                  <PixInput
                    class="correction-qrocm-answer__input"
                    @value="{{block.answer}}"
                    size={{inc block.answer.length}}
                    @id="{{block.input}}"
                    aria-label={{block.ariaLabel}}
                    aria-labelledby={{block.labelledBy}}
                    aria-describedby={{if block.resultLabel (concat block.input "-result")}}
                    disabled
                  />
                {{/if}}
                {{#if block.solution}}
                  <p class="correction-qrocm__solution">
                    <span class="sr-only">{{t "pages.comparison-window.results.a11y.the-answer-was"}}</span>
                    <FormattedSolution class="correction-qrocm__solution-text" @solutionToDisplay={{block.solution}} />
                  </p>
                {{/if}}
              </div>
            {{/if}}
          {{/if}}

          {{#if block.breakline}}
            <br />
          {{/if}}
        {{/each}}
        {{#unless this.isCorrectAnswer}}
          {{#unless this.shouldDisplayAnswersUnderInputs}}
            <p class="comparison-window-solution">
              <span class="sr-only">{{t "pages.comparison-window.results.a11y.the-answer-was"}}</span>
              <FormattedSolution
                class="correction-qrocm__solution-text"
                @solutionToDisplay={{this.formattedSolution}}
              />
            </p>
          {{/unless}}
        {{/unless}}
      </div>
    </div>
  </template>
  @service intl;

  get blocks() {
    const answersEvaluations = this.args.answersEvaluation ? [...this.args.answersEvaluation] : null;
    const expectedAnswers = [...this.expectedAnswers];

    return nameProposalFields(proposalsAsBlocks(this.args.challenge.get('proposals')), this.intl).map((block) => {
      if (block.input && block.text) {
        block.textId = `${block.input}-text`;
        block.labelledBy = block.textId;
      }
      if (!block.input || !answersEvaluations) {
        return block;
      }
      const answerEvaluation = answersEvaluations.shift();
      block.answer = this.isSkipped ? this.intl.t('common.answer-state.aband') : this.answersAsObject[block.input];
      block.inputClass = this.getInputClass(this.isSkipped, answerEvaluation);
      block.resultLabel = this.getResultLabel(this.isSkipped, answerEvaluation);
      if (this.shouldDisplayAnswersUnderInputs && !answerEvaluation) {
        block.solution = expectedAnswers.shift();
      }
      return block;
    });
  }

  get isCorrectAnswer() {
    return this.args.answer.result === CHALLENGE_OK_FLAG;
  }

  get formattedSolution() {
    if (this.args.solutionToDisplay) {
      return this.args.solutionToDisplay;
    }
    if (this.shouldDisplayAnswersUnderInputs) {
      return null;
    }
    const expectedAnswers = this.expectedAnswers;
    const formattedExpectedAnswers = expectedAnswers.join(
      ` ${this.intl.t('pages.comparison-window.results.solutions.or')} `,
    );
    return `${formattedExpectedAnswers} ${this.intl.t('pages.comparison-window.results.solutions.end')}`;
  }

  get isSkipped() {
    return this.args.answer.value === SKIPPED_FLAG;
  }

  get isIncorrectOrSkipped() {
    return this.isSkipped || !this.isCorrectAnswer;
  }

  get answersAsObject() {
    const escapedProposals = this.args.challenge.get('proposals').replace(/(\n\n|\n)/gm, '<br>');
    const labels = labelsAsObject(htmlSafe(escapedProposals).toString());
    return answersAsObject(this.args.answer.value, Object.keys(labels));
  }

  get solutions() {
    return load(this.args.solution);
  }

  get inputCount() {
    return Object.keys(this.answersAsObject).length;
  }

  get solutionsCount() {
    return Object.keys(this.solutions).length;
  }

  get expectedAnswers() {
    if (!this.args.solutionsWithoutGoodAnswers) return [];
    return this.args.solutionsWithoutGoodAnswers.length
      ? this.args.solutionsWithoutGoodAnswers.slice(0, this.inputCount)
      : this.extractSolutionsFromSolutionObject(this.solutions, this.inputCount);
  }

  get shouldDisplayAnswersUnderInputs() {
    return this.isIncorrectOrSkipped && this.solutionsCount === this.inputCount;
  }

  extractSolutionsFromSolutionObject(solutions, sliceEndIndex) {
    return Object.values(solutions)
      .slice(0, sliceEndIndex)
      .map((solutionVariants) => solutionVariants[0]);
  }

  getInputClass(isEmptyAnswer, isCorrectAnswer) {
    const CSS_PREPEND = 'correction-qroc-box-answer--';
    switch (true) {
      case isEmptyAnswer:
        return `${CSS_PREPEND}aband`;
      case isCorrectAnswer:
        return `${CSS_PREPEND}correct`;
      default:
        return `${CSS_PREPEND}wrong`;
    }
  }

  getResultLabel(isEmptyAnswer, isCorrectAnswer) {
    switch (true) {
      case isEmptyAnswer:
        return this.intl.t('pages.comparison-window.results.a11y.skipped-answer');
      case isCorrectAnswer:
        return this.intl.t('pages.comparison-window.results.a11y.good-answer');
      default:
        return this.intl.t('pages.comparison-window.results.a11y.wrong-answer');
    }
  }
}
