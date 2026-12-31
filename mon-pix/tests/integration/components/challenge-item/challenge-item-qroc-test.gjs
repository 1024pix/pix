import { render } from '@1024pix/ember-testing-library';
import ChallengeItemQroc from 'mon-pix/components/challenge-item/challenge-item-qroc';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Challenge item QROC', function (hooks) {
  setupIntlRenderingTest(hooks);

  const state = {};

  hooks.beforeEach(function () {
    state.assessment = {
      hasTimeoutChallenge: false,
    };
  });

  test('should render the form', async function (assert) {
    const challenge = {
      timer: false,
    };
    const answer = null;

    await render(
      <template>
        <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
      </template>,
    );

    assert.dom('.qroc-proposal').exists();
  });

  module('When format is a paragraph', function () {
    test('should display a textarea', async function (assert) {
      // given
      const challenge = {
        timer: false,
        format: 'paragraphe',
        proposals: 'mon label: ${myInput}',
      };
      const answer = {};

      // when
      const screen = await render(
        <template>
          <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
        </template>,
      );

      // then
      assert.dom(screen.getByRole('textbox', { name: 'mon label:' })).exists();
    });
  });

  module('When format is a sentence', function () {
    test('should display an input', async function (assert) {
      // given
      const challenge = {
        timer: false,
        format: 'phrase',
        proposals: 'mon label: ${myInput}',
      };
      const answer = {};

      // when
      const screen = await render(
        <template>
          <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
        </template>,
      );

      // then
      assert.dom(screen.getByRole('textbox', { name: 'mon label:' })).exists();
      assert.dom(screen.getByRole('textbox', { name: 'mon label:' })).hasAttribute('type', 'text');
    });
  });

  module('When format is a number', function () {
    test('should display an input with number type', async function (assert) {
      // given
      const challenge = {
        timer: false,
        format: 'nombre',
        proposals: 'mon label: ${myInput}',
      };
      const answer = {};

      // when
      const screen = await render(
        <template>
          <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
        </template>,
      );

      // then
      assert.dom(screen.getByRole('spinbutton', { name: 'mon label:' })).exists();
      assert.dom(screen.getByRole('spinbutton', { name: 'mon label:' })).hasAttribute('type', 'number');
    });
  });

  module('When format is neither a paragraph nor a phrase', function () {
    [
      { format: 'petit', expectedSize: '11' },
      { format: 'mots', expectedSize: '20' },
      { format: 'unreferenced_format', expectedSize: '20' },
    ].forEach((data) => {
      test(`should display an input with expected size (${data.expectedSize}) when format is ${data.format}`, async function (assert) {
        // given
        const challenge = {
          timer: false,
          format: data.format,
          proposals: 'mon label: ${myInput}',
        };
        const answer = {};

        // when
        const screen = await render(
          <template>
            <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
          </template>,
        );

        // then
        assert.dom(screen.getByRole('textbox', { name: 'mon label:' })).exists();
        assert.dom(screen.getByRole('textbox', { name: 'mon label:' })).hasAttribute('size', data.expectedSize);
      });
    });
  });

  module('Whatever the format', function () {
    [
      { format: 'mots', cssClass: '.challenge-response__proposal', inputType: 'input' },
      { format: 'phrase', cssClass: '.challenge-response__proposal--sentence', inputType: 'input' },
      { format: 'paragraphe', cssClass: '.challenge-response__proposal--paragraph', inputType: 'textarea' },
      { format: 'unreferenced_format', cssClass: '.challenge-response__proposal', inputType: 'input' },
    ].forEach((data) => {
      module(`Component behavior when the user clicks on the ${data.inputType}:`, function () {
        test('should not display autocompletion answers', async function (assert) {
          // given
          const challenge = {
            timer: false,
            format: data.format,
            proposals: 'mon label: ${myInput}',
          };
          const answer = { value: '' };

          // when
          const screen = await render(
            <template>
              <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
            </template>,
          );

          // then
          assert.dom(screen.getByRole('textbox', { name: 'mon label:' })).hasAttribute('autocomplete', 'nope');
        });
      });

      module('Component behavior when user fill input of challenge:', function () {
        test('should display a value when a non-empty value is providing by user', async function (assert) {
          // given
          const challenge = {
            timer: false,
            format: data.format,
            proposals: 'mon label: ${myInput}',
          };
          const answer = { value: 'myValue' };

          // when
          const screen = await render(
            <template>
              <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
            </template>,
          );

          // then
          assert.strictEqual(screen.getByRole('textbox', { name: 'mon label:' }).value, 'myValue');
        });
      });

      module('Component behavior when user skip challenge:', function () {
        [
          { input: 'aband', output: 'aband' },
          { input: '#aband#', output: '#aband#' },
          { input: 'aband#', output: 'aband#' },
          { input: 'ABAND', output: 'ABAND' },
          { input: '#ABAND', output: '#ABAND' },
          { input: 'ABAND#', output: 'ABAND#' },
          { input: '#ABAND#', output: '' },
          { input: '', output: '' },
        ].forEach(({ input, output }) => {
          test(`should display '' value ${input} is providing to component`, async function (assert) {
            // given
            const challenge = {
              timer: false,
              format: data.format,
              proposals: 'mon label: ${myInput}',
            };
            const answer = { value: input };

            // when
            const screen = await render(
              <template>
                <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
              </template>,
            );

            // then
            assert.strictEqual(screen.getByRole('textbox', { name: 'mon label:' }).value, output);
          });
        });
      });
    });
  });

  module('when default value is defined in proposals', function () {
    test('should prefill input with default value', async function (assert) {
      // given
      const challenge = {
        timer: false,
        format: 'mots',
        proposals: 'mon label: ${myInput value="c\'est prérempli !!!"}',
      };
      const answer = {};

      // when
      const screen = await render(
        <template>
          <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
        </template>,
      );

      // then
      assert.strictEqual(screen.getByRole('textbox', { name: 'mon label:' }).value, "c'est prérempli !!!");
    });

    test('should prefill number input with default value', async function (assert) {
      // given
      const challenge = {
        timer: false,
        format: 'nombre',
        proposals: 'mon label: ${myInput value=42}',
      };
      const answer = {};

      // when
      const screen = await render(
        <template>
          <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
        </template>,
      );

      // then
      assert.strictEqual(screen.getByRole('spinbutton', { name: 'mon label:' }).value, '42');
    });
  });

  module('accessible name of the field', function () {
    [
      { format: 'paragraphe', role: 'textbox' },
      { format: 'phrase', role: 'textbox' },
      { format: 'nombre', role: 'spinbutton' },
      { format: 'mots', role: 'textbox' },
    ].forEach(({ format, role }) => {
      [
        { proposals: '${myInput}', expectedName: 'Réponse 1' },
        { proposals: '\n${myInput} €', expectedName: 'Réponse 1' },
        { proposals: '${myInput§Année de construction}', expectedName: 'Année de construction' },
        { proposals: 'Nom : ${myInput}', expectedName: 'Nom :' },
      ].forEach(({ proposals, expectedName }) => {
        test(`should be "${expectedName}" when format is ${format} and proposals are ${JSON.stringify(proposals)}`, async function (assert) {
          // given
          const challenge = { timer: false, format, proposals };
          const answer = {};

          // when
          const screen = await render(
            <template>
              <ChallengeItemQroc @challenge={{challenge}} @answer={{answer}} @assessment={{state.assessment}} />
            </template>,
          );

          // then
          assert.dom(screen.getByRole(role, { name: expectedName })).exists();
        });
      });
    });
  });
});
