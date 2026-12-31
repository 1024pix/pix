import { render, within } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import ModuleQabElement, { NEXT_CARD_DELAY } from 'mon-pix/components/module/element/qab/qab';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';
import { waitForDialog } from '../../../helpers/wait-for';

module('Integration | Component | Module | QAB', function (hooks) {
  setupIntlRenderingTest(hooks);

  let clock, passageEventService, passageEventRecordStub;

  hooks.beforeEach(function () {
    clock = sinon.useFakeTimers();
    passageEventService = this.owner.lookup('service:passageEvents');
    passageEventRecordStub = sinon.stub(passageEventService, 'record');
  });

  hooks.afterEach(function () {
    clock.restore();
    passageEventRecordStub.restore();
  });

  async function goToNextCard(screen) {
    await click(screen.getByRole('button', { name: /^(Carte suivante|Voir mon score)$/ }));
    await clock.tickAsync(NEXT_CARD_DELAY);
  }

  test('it should display a QAB with a single card with two proposal', async function (assert) {
    // given
    const qabElement = _getQabElement();

    // when
    const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);

    // then
    assert.ok(screen.getByText('Maintenant, entraînez-vous sur des exemples concrets !'));
    assert.ok(screen.getByText('Les boules de pétanques sont creuses.'));
    assert.ok(screen.getByRole('button', { name: 'Option A: Vrai' }));
    assert.ok(screen.getByRole('button', { name: 'Option B: Faux' }));
  });

  test('it should name the group of proposals with the current card', async function (assert) {
    // given
    const qabElement = _getQabElement();
    const onAnswer = sinon.stub();

    // when
    const screen = await render(
      <template><ModuleQabElement @element={{qabElement}} @onAnswer={{onAnswer}} /></template>,
    );

    // then
    const proposals = screen.getByRole('group', {
      name: 'Les boules de pétanques sont creuses. - 2 réponses possibles',
    });
    assert.strictEqual(within(proposals).getAllByRole('button').length, 2);

    // when
    await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
    await goToNextCard(screen);

    // then
    assert.dom(screen.getByRole('group', { name: 'Les chiens ne transpirent pas. - 2 réponses possibles' })).exists();

    // when
    await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
    await goToNextCard(screen);

    // then
    assert.dom(screen.queryByRole('group', { name: /2 réponses possibles/ })).doesNotExist();
  });

  module('when proposal A is the solution', function () {
    test('should display the correct proposal as success', async function (assert) {
      // given
      const solution = 'A';
      const qabElement = _getQabElement(solution);

      // when
      const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);

      // then
      assert.dom(screen.getByRole('button', { name: 'Option A: Vrai' })).hasClass('qab-proposal-button--success');
      assert.dom(screen.getByRole('button', { name: 'Option B: Faux' })).hasClass('qab-proposal-button--error');
    });
  });

  module('when proposal B is the solution', function () {
    test('should display the correct proposal as success', async function (assert) {
      // given
      const solution = 'B';
      const qabElement = _getQabElement(solution);

      // when
      const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);

      // then
      assert.dom(screen.getByRole('button', { name: 'Option A: Vrai' })).hasClass('qab-proposal-button--error');
      assert.dom(screen.getByRole('button', { name: 'Option B: Faux' })).hasClass('qab-proposal-button--success');
    });
  });

  module('when user answers a card', function () {
    test('it should keep the card and its result until user asks for the next one', async function (assert) {
      // given
      const qabElement = _getQabElement();
      const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);
      assert.dom(screen.queryByRole('button', { name: 'Carte suivante' })).doesNotExist();

      // when
      await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
      await clock.tickAsync(10000);

      // then
      assert.dom(screen.getByRole('status')).hasText('Bonne réponse !');
      assert.dom(screen.getByRole('button', { name: 'Option A: Vrai' })).hasAttribute('aria-pressed', 'true');
      assert.dom(screen.getByRole('button', { name: 'Option B: Faux' })).hasAttribute('aria-pressed', 'false');
      const nextButton = screen.getByRole('button', { name: 'Carte suivante' });
      assert.dom(nextButton).isFocused();
      assert.dom(nextButton).hasAttribute('aria-describedby', screen.getByRole('status').id);
    });

    test('it should not skip the result when user holds the Enter key', async function (assert) {
      // given
      const qabElement = _getQabElement();
      const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);
      await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
      const nextButton = screen.getByRole('button', { name: 'Carte suivante' });

      // when
      const firstPress = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      const heldKey = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
      nextButton.dispatchEvent(firstPress);
      nextButton.dispatchEvent(heldKey);

      // then
      assert.false(firstPress.defaultPrevented);
      assert.true(heldKey.defaultPrevented);
    });

    test('it should go to the next card only once when user clicks twice', async function (assert) {
      // given
      const qabElement = _getQabElement();
      const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);
      await click(screen.getByRole('button', { name: 'Option A: Vrai' }));

      // when
      const nextButton = screen.getByRole('button', { name: 'Carte suivante' });
      await click(nextButton);
      await click(nextButton);
      await clock.tickAsync(NEXT_CARD_DELAY);

      // then
      assert.dom(screen.getByText('Les chiens ne transpirent pas.')).exists();
      assert.dom(screen.queryByText('Série terminée')).doesNotExist();
    });

    test('it should display the next card and send an event', async function (assert) {
      // given
      const qabElement = _getQabElement();

      // when
      const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);
      await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
      await goToNextCard(screen);

      // then
      sinon.assert.calledWithExactly(passageEventRecordStub, {
        type: 'QAB_CARD_ANSWERED',
        data: {
          cardId: qabElement.cards[0].id,
          answer: 'A',
          status: 'ok',
          elementId: qabElement.id,
        },
      });

      assert.dom(screen.getByText('Les chiens ne transpirent pas.')).exists();
    });

    module('when user chooses proposal A', function () {
      test('should display proposal A as selected and card status as success', async function (assert) {
        // given
        const qabElement = _getQabElement();

        // when
        const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);
        await click(screen.getByRole('button', { name: 'Option A: Vrai' }));

        // then
        assert.dom(screen.getByRole('button', { name: 'Option A: Vrai' })).hasClass('qab-proposal-button--selected');
        assert.dom(screen.getByRole('button', { name: 'Option A: Vrai' })).hasAttribute('aria-disabled', 'true');
        assert
          .dom(screen.getByRole('button', { name: 'Option B: Faux' }))
          .doesNotHaveClass('qab-proposal-button--selected');
        assert.dom(screen.getByRole('button', { name: 'Option B: Faux' })).hasAttribute('aria-disabled', 'true');
        assert.dom(screen.getByRole('status')).hasText('Bonne réponse !');
        await goToNextCard(screen);
        assert.dom(screen.getByRole('group', { name: 'Les chiens ne transpirent pas.' })).isFocused();
        assert.dom(screen.getByRole('status')).hasText('');
      });
    });

    module('when user chooses proposal B', function () {
      test('should display proposal B as selected and card status as error, and send an event with ko status', async function (assert) {
        // given
        const qabElement = _getQabElement();

        // when
        const screen = await render(<template><ModuleQabElement @element={{qabElement}} /></template>);
        await click(screen.getByRole('button', { name: 'Option B: Faux' }));

        // then
        sinon.assert.calledWithExactly(passageEventRecordStub, {
          type: 'QAB_CARD_ANSWERED',
          data: {
            cardId: qabElement.cards[0].id,
            answer: 'B',
            status: 'ko',
            elementId: qabElement.id,
          },
        });
        assert
          .dom(screen.getByRole('button', { name: 'Option A: Vrai' }))
          .doesNotHaveClass('qab-proposal-button--selected');
        assert.dom(screen.getByRole('button', { name: 'Option A: Vrai' })).hasAttribute('aria-disabled', 'true');
        assert.dom(screen.getByRole('button', { name: 'Option B: Faux' })).hasClass('qab-proposal-button--selected');
        assert.dom(screen.getByRole('button', { name: 'Option B: Faux' })).hasAttribute('aria-disabled', 'true');
        assert.dom(screen.getByRole('status')).hasText('Mauvaise réponse.');
        await goToNextCard(screen);
        assert.dom(screen.getByRole('group', { name: 'Les chiens ne transpirent pas.' })).isFocused();
      });
    });

    module('when user answers the last card', function () {
      test('should display the score card, a feedback and call "onAnswer" function passed as argument', async function (assert) {
        // given
        const qabElement = _getQabElement();
        const onAnswerStub = sinon.stub();

        // when
        const screen = await render(
          <template><ModuleQabElement @element={{qabElement}} @onAnswer={{onAnswerStub}} /></template>,
        );
        await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
        await goToNextCard(screen);
        await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
        await goToNextCard(screen);

        // then
        sinon.assert.calledWithExactly(onAnswerStub, {
          element: qabElement,
        });

        assert.dom(screen.getByText('Votre score : 1/2')).exists();
        assert.dom('.qab-score-card').isFocused();
        assert.dom(screen.getByText('Continuez comme ça !')).exists();
        assert.dom(screen.getByRole('button', { name: 'Réessayer' })).exists();
      });

      module('when there is no feedback', function () {
        test('should also display the retry button', async function (assert) {
          // given
          const qabElement = { ..._getQabElement(), feedback: undefined };
          const onAnswerStub = sinon.stub();

          // when
          const screen = await render(
            <template><ModuleQabElement @element={{qabElement}} @onAnswer={{onAnswerStub}} /></template>,
          );
          await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
          await goToNextCard(screen);
          await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
          await goToNextCard(screen);

          // then
          assert.dom(screen.getByRole('button', { name: 'Réessayer' })).exists();
        });
      });

      module('when user clicks the retry button', function () {
        test('should reset the component, display the first card and send an event', async function (assert) {
          // given
          const qabElement = _getQabElement();
          const onAnswerStub = sinon.stub();
          const onRetrySpy = sinon.spy();

          // when
          const screen = await render(
            <template>
              <ModuleQabElement @element={{qabElement}} @onAnswer={{onAnswerStub}} @onRetry={{onRetrySpy}} />
            </template>,
          );
          await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
          await goToNextCard(screen);
          await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
          await goToNextCard(screen);
          await click(screen.getByRole('button', { name: 'Réessayer' }));

          // then
          assert.dom(screen.getByText('Les chiens ne transpirent pas.')).exists();
          assert.dom(screen.getByText('Maintenant, entraînez-vous sur des exemples concrets !')).exists();
          assert.dom(screen.getByText('Les boules de pétanques sont creuses.')).exists();

          const recordQabCardRetriedCall = passageEventRecordStub.getCall(2);
          sinon.assert.calledWith(onRetrySpy, { element: qabElement });
          assert.deepEqual(recordQabCardRetriedCall.args, [
            {
              type: 'QAB_RETRIED',
              data: {
                elementId: qabElement.id,
              },
            },
          ]);
        });
      });
    });
  });

  test('should display report button', async function (assert) {
    // given
    const qabElement = _getQabElement();
    const onAnswerStub = sinon.stub();

    // when
    const screen = await render(
      <template><ModuleQabElement @element={{qabElement}} @onAnswer={{onAnswerStub}} /></template>,
    );

    await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
    await goToNextCard(screen);
    await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
    await goToNextCard(screen);

    // then
    assert.dom(screen.getByRole('button', { name: t('pages.modulix.issue-report.aria-label') })).exists();
  });

  module('when user clicks on report button', function () {
    test('should display issue-report modal with a form inside', async function (assert) {
      // given
      const qabElement = _getQabElement();
      const onAnswerStub = sinon.stub();

      // when
      const screen = await render(
        <template>
          <div id="modal-container"></div>
          <ModuleQabElement @element={{qabElement}} @onAnswer={{onAnswerStub}} />
        </template>,
      );

      await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
      await goToNextCard(screen);
      await click(screen.getByRole('button', { name: 'Option A: Vrai' }));
      await goToNextCard(screen);

      /* Le runAllAsync permet de faire passer ce test, bloqué à cause du PixSelect présent dans la modale.
        Le problème vient du modifier on-click-outside du PixSelect */
      await clock.runAllAsync();

      await click(screen.getByRole('button', { name: t('pages.modulix.issue-report.aria-label') }));
      await waitForDialog();

      // then
      assert.dom(screen.getByRole('dialog')).exists();
      assert.dom(screen.getByRole('heading', { name: t('pages.modulix.issue-report.modal.title'), level: 1 })).exists();
    });
  });
});

function _getQabElement(solution = 'A') {
  return {
    id: 'ed795d29-5f04-499c-a9c8-4019125c5cb1',
    type: 'qab',
    instruction:
      '<p><strong>Maintenant, entraînez-vous sur des exemples concrets !</strong> </p> <p> Pour chaque exemple, choisissez si l’affirmation est <strong>vraie</strong> ou <strong>fausse</strong>.</p>',
    cards: [
      {
        id: 'e222b060-7c18-4ee2-afe2-2ae27c28946a',
        image: {
          url: 'https://assets.pix.org/modules/bac-a-sable/boules-de-petanque.jpg',
          altText: '',
        },
        text: 'Les boules de pétanques sont creuses.',
        proposalA: 'Vrai',
        proposalB: 'Faux',
        solution,
      },
      {
        id: '57056894-8e1b-4da9-96b6-0bd4187412b8',
        text: 'Les chiens ne transpirent pas.',
        proposalA: 'Vrai',
        proposalB: 'Faux',
        solution: 'B',
      },
    ],
    feedback: {
      diagnosis: '<p>Continuez comme ça !</p>',
    },
  };
}
