import { render } from '@1024pix/ember-testing-library';
import EmberObject from '@ember/object';
// eslint-disable-next-line no-restricted-imports
import { find, findAll } from '@ember/test-helpers';
import QrocmIndSolutionPanel from 'mon-pix/components/solution-panel/qrocm-ind-solution-panel';
import { getDescription } from 'mon-pix/tests/helpers/get-description';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

const ANSWER = '.correction-qrocm__answer';
const INPUT = 'input.correction-qrocm-answer__input';
const PARAGRAPH = 'textarea.correction-qrocm-answer__input-paragraph';
const SENTENCE = 'input.correction-qrocm-answer__input-sentence';
const SOLUTION_BLOCK = '.correction-qrocm__solution';
const SOLUTION_TEXT = '.correction-qrocm__solution-text';

const NO_ANSWER_POSITION = 0;
const WRONG_ANSWER_POSITION = 1;
const CORRECT_ANSWER_POSITION = 2;

module('Integration | Component | QROCm ind solution panel', function (hooks) {
  setupIntlRenderingTest(hooks);

  const assessment = EmberObject.create({ id: 'assessment_id' });
  const challenge = EmberObject.create({
    id: 'challenge_id',
    proposals: '**blabla** : ${key1}\nCarte mémoire (SD) : ${key2}\nanswer : ${key3}',
    format: 'petit',
  });
  const answer = EmberObject.create({
    id: 'answer_id',
    value: `key1: ''\nkey2: 'wrongAnswer2'\nkey3: 'rightAnswer3'`,
    resultDetails: 'key1: false\nkey2: false\nkey3: true',
    assessment,
    challenge,
  });
  const solution = 'key1:\n- rightAnswer1\n' + 'key2:\n- rightAnswer20\n- rightAnswer21\n' + 'key3 :\n- rightAnswer3';

  const state = {};

  [
    { format: 'petit', input: INPUT },
    { format: 'phrase', input: SENTENCE },
    { format: 'paragraphe', input: PARAGRAPH },
    { format: 'unreferenced_format', input: INPUT },
  ].forEach((data) => {
    module(`Whatever the format (testing "${data.format}" format)`, function (hooks) {
      let screen;

      hooks.beforeEach(async function () {
        // given
        state.answer = answer;
        state.solution = solution;
        state.challenge = challenge;
        state.solutionToDisplay = undefined;
        challenge.set('format', data.format);

        // when
        screen = await render(
          <template>
            <QrocmIndSolutionPanel
              @answer={{state.answer}}
              @solution={{state.solution}}
              @challenge={{state.challenge}}
            />
          </template>,
        );
      });

      test('should display the labels', function (assert) {
        const labels = screen.getAllByText((_, element) => element.tagName.toLowerCase() === 'label');
        assert.strictEqual(labels.length, 3);
        assert.strictEqual(labels[0].innerHTML.trim(), '<strong>blabla</strong> :');
        assert.strictEqual(labels[1].innerHTML.trim(), '<br>Carte mémoire (SD) :');
        assert.strictEqual(labels[2].innerHTML.trim(), '<br>answer :');
      });

      module('When the answer is correct', function () {
        test('should display the correct answer in green bold', async function (assert) {
          // then
          const correctAnswerText = findAll(ANSWER)[CORRECT_ANSWER_POSITION];
          assert.true(correctAnswerText.classList.contains('correction-qroc-box-answer--correct'));
        });

        test('should display the given answer value with a valid description', async function (assert) {
          // then
          const correctInput = findAll(data.input)[CORRECT_ANSWER_POSITION];
          assert.strictEqual(correctInput.value, 'rightAnswer3');
          assert.strictEqual(getDescription(correctInput), t('pages.comparison-window.results.a11y.good-answer'));
        });

        test('should not display the solution block', async function (assert) {
          // then
          const solutionBlockList = findAll(SOLUTION_BLOCK);
          const correctSolutionBlock = solutionBlockList[CORRECT_ANSWER_POSITION];

          assert.notOk(correctSolutionBlock);
          assert.strictEqual(solutionBlockList.length, 2);
        });
      });

      module('When there is no answer', function () {
        const EMPTY_DEFAULT_MESSAGE = 'Pas de réponse';

        test('should display one solution in bold green', async function (assert) {
          // then
          const noAnswerSolutionBlock = findAll(SOLUTION_BLOCK)[NO_ANSWER_POSITION];
          const noAnswerSolutionText = findAll(SOLUTION_TEXT)[NO_ANSWER_POSITION];

          assert.ok(noAnswerSolutionBlock);
          assert.ok(noAnswerSolutionText);
          assert.ok(noAnswerSolutionText.textContent.includes('rightAnswer1'));
        });

        test('should display the empty answer with the default message "Pas de réponse" in italic', async function (assert) {
          // then
          const answerInputContainer = findAll(ANSWER)[NO_ANSWER_POSITION];
          const answerInput = findAll(data.input)[0];

          assert.ok(answerInput);
          assert.strictEqual(answerInput.value, EMPTY_DEFAULT_MESSAGE);
          assert.strictEqual(getDescription(answerInput), t('pages.comparison-window.results.a11y.skipped-answer'));
          assert.true(answerInputContainer.classList.contains('correction-qroc-box-answer--aband'));
        });
      });

      module('When the answer is wrong', function () {
        test('should display one solution in bold green', async function (assert) {
          // then
          const wrongSolutionBlock = findAll(SOLUTION_BLOCK)[WRONG_ANSWER_POSITION];
          const wrongSolutionText = findAll(SOLUTION_TEXT)[WRONG_ANSWER_POSITION];

          assert.ok(wrongSolutionBlock);
          assert.ok(wrongSolutionText);
        });

        test('should display the solutionToDisplay if exist', async function (assert) {
          // when
          const solutionToDisplay = 'Ceci est la solution !';
          state.solutionToDisplay = solutionToDisplay;
          await render(
            <template>
              <QrocmIndSolutionPanel
                @challenge={{state.challenge}}
                @solution={{state.solution}}
                @answer={{state.answer}}
                @solutionToDisplay={{state.solutionToDisplay}}
              />
            </template>,
          );

          // then
          assert.dom('.comparison-window-solution').exists();
          assert.ok(find('.comparison-window-solution__text').textContent.includes(solutionToDisplay));
        });

        test('should display the wrong answer in line-throughed bold', async function (assert) {
          // then
          const answerInput = findAll(ANSWER)[WRONG_ANSWER_POSITION];

          assert.ok(answerInput);
          assert.true(answerInput.classList.contains('correction-qroc-box-answer--wrong'));
        });

        test('should display the given answer value with a wrong description', async function (assert) {
          // then
          const wrongInput = findAll(data.input)[WRONG_ANSWER_POSITION];

          assert.strictEqual(wrongInput.value, 'wrongAnswer2');
          assert.strictEqual(getDescription(wrongInput), t('pages.comparison-window.results.a11y.wrong-answer'));
        });

        test('should display the solution value', async function (assert) {
          // then
          const wrongSolutionText = findAll(SOLUTION_TEXT)[WRONG_ANSWER_POSITION];

          assert.ok(wrongSolutionText.textContent.includes('rightAnswer20'));
        });
      });
    });
  });

  module('When format is neither a paragraph nor a phrase', function (hooks) {
    hooks.beforeEach(function () {
      state.answer = answer;
      state.solution = solution;
      state.challenge = challenge;
    });

    test(`should display a disabled input with size based on the length of the value`, async function (assert) {
      //given
      const EMPTY_DEFAULT_MESSAGE = 'Pas de réponse';
      //when
      await render(
        <template>
          <QrocmIndSolutionPanel @challenge={{state.challenge}} @answer={{state.answer}} @solution={{state.solution}} />
        </template>,
      );
      //then

      assert.dom(PARAGRAPH).doesNotExist();
      assert.strictEqual(find(INPUT).tagName, 'INPUT');
      assert.strictEqual(find(INPUT).value, EMPTY_DEFAULT_MESSAGE);
      assert.strictEqual(find(INPUT).getAttribute('size'), String(EMPTY_DEFAULT_MESSAGE.length + 1));
      assert.strictEqual(getDescription(find(INPUT)), 'Question passée');
      assert.true(find(INPUT).hasAttribute('disabled'));
    });
  });

  module('When format is a paragraph', function (hooks) {
    hooks.beforeEach(function () {
      state.answer = answer;
      state.solution = solution;
      state.challenge = challenge;
      challenge.set('format', 'paragraphe');
    });

    test('should display a disabled textarea', async function (assert) {
      // when
      await render(
        <template>
          <QrocmIndSolutionPanel @answer={{state.answer}} @solution={{state.solution}} @challenge={{state.challenge}} />
        </template>,
      );

      // then
      assert.dom(INPUT).doesNotExist();
      assert.dom(SENTENCE).doesNotExist();
      assert.strictEqual(find(PARAGRAPH).tagName, 'TEXTAREA');
      assert.strictEqual(getDescription(find(PARAGRAPH)), 'Question passée');
      assert.true(find(PARAGRAPH).hasAttribute('disabled'));
    });
  });

  module('When format is a sentence', function (hooks) {
    hooks.beforeEach(function () {
      state.answer = answer;
      state.solution = solution;
      state.challenge = challenge;
      challenge.set('format', 'phrase');
    });

    test('should display a disabled input', async function (assert) {
      // when
      await render(
        <template>
          <QrocmIndSolutionPanel @answer={{state.answer}} @solution={{state.solution}} @challenge={{state.challenge}} />
        </template>,
      );

      // then
      assert.dom(INPUT).doesNotExist();
      assert.dom(PARAGRAPH).doesNotExist();
      assert.strictEqual(find(SENTENCE).tagName, 'INPUT');
      assert.strictEqual(getDescription(find(SENTENCE)), 'Question passée');
      assert.true(find(SENTENCE).hasAttribute('disabled'));
    });
  });

  module('When the whole question was skipped', function (hooks) {
    hooks.beforeEach(function () {
      const skippedAnswer = EmberObject.create({
        id: 'answer_id',
        value: '#ABAND#',
        resultDetails: 'key1: false\nkey2: false\nkey3: false',
        assessment,
        challenge,
      });
      state.answer = skippedAnswer;
      state.solution = solution;
      state.challenge = challenge;
      challenge.set('format', 'petit');
    });

    test('should display "Pas de réponse" for every input with a skipped description', async function (assert) {
      // when
      await render(
        <template>
          <QrocmIndSolutionPanel @answer={{state.answer}} @solution={{state.solution}} @challenge={{state.challenge}} />
        </template>,
      );

      // then
      const inputs = findAll(INPUT);
      assert.strictEqual(inputs.length, 3);
      inputs.forEach((input) => {
        assert.strictEqual(input.value, 'Pas de réponse');
        assert.strictEqual(getDescription(input), t('pages.comparison-window.results.a11y.skipped-answer'));
      });

      findAll(ANSWER).forEach((answerContainer) => {
        assert.true(answerContainer.classList.contains('correction-qroc-box-answer--aband'));
      });
    });
  });

  ['petit', 'phrase', 'paragraphe'].forEach((format) => {
    test(`should name each field with its text and describe it with its result when format is ${format}`, async function (assert) {
      // given
      const challenge = EmberObject.create({
        id: 'challenge_id',
        proposals: 'Le premier mot : ${key1}\nNom : ${key2}',
        format,
      });
      const answer = EmberObject.create({
        id: 'answer_id',
        value: "key1: 'un'\nkey2: 'deux'",
        resultDetails: 'key1: true\nkey2: false',
        assessment,
        challenge,
      });
      const solution = 'key1:\n- un\nkey2:\n- trois';

      // when
      const screen = await render(
        <template>
          <QrocmIndSolutionPanel @answer={{answer}} @solution={{solution}} @challenge={{challenge}} />
        </template>,
      );

      // then
      const firstField = screen.getByRole('textbox', { name: /^Le premier mot :/ });
      const secondField = screen.getByRole('textbox', { name: /^Nom :/ });
      assert.strictEqual(firstField.value, 'un');
      assert.strictEqual(getDescription(firstField), t('pages.comparison-window.results.a11y.good-answer'));
      assert.strictEqual(secondField.value, 'deux');
      assert.strictEqual(getDescription(secondField), t('pages.comparison-window.results.a11y.wrong-answer'));
    });
  });
});
