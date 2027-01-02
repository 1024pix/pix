import { clickByName, getScreen, visit } from '@1024pix/ember-testing-library';
import { click, currentURL, fillIn, findAll, triggerEvent } from '@ember/test-helpers';
import { setupApplicationTest } from 'ember-qunit';
import { setupMirage } from 'mon-pix/tests/test-support/setup-mirage';
import { module, test } from 'qunit';

module('Acceptance | Displaying a QROC challenge', function (hooks) {
  setupApplicationTest(hooks);
  setupMirage(hooks);
  let assessment;
  let qrocChallenge;

  module('with input format', function (hooks) {
    hooks.beforeEach(async function () {
      qrocChallenge = this.server.create('challenge', 'forCompetenceEvaluation', 'QROC');
      assessment = this.server.create('assessment', 'ofCompetenceEvaluationType', { nextChallenge: qrocChallenge });
    });

    module('When challenge is an auto validated embed (autoReply=true)', function (hooks) {
      let screen;

      hooks.beforeEach(async function () {
        // given
        this.server.create('challenge', 'forCompetenceEvaluation', 'QROC', 'withAutoReply', 'withEmbed');
        this.server.create('challenge', 'forCompetenceEvaluation', 'QROC', 'withAutoReply', 'withEmbed');

        // when
        screen = await visit(`/assessments/${assessment.id}/challenges/0`);
        await click(screen.getByLabelText('Je passe et je vais à la prochaine question'));
      });

      test('should render challenge information and question', function (assert) {
        // then
        assert.dom(screen.queryByRole('heading', { level: 2, name: 'Votre réponse' })).doesNotExist();
      });

      test('should display the alert box when user validates without successfully finishing the embed', async function (assert) {
        // when
        assert.dom('.challenge-response__alert').doesNotExist();
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.dom('.challenge-response__alert[role="alert"]').exists();
        assert
          .dom('.challenge-response__alert')
          .hasText('“Vous pouvez valider” s‘affiche quand l‘épreuve est réussie. Essayez encore ou passez.');
      });

      test('should go to the next challenge when user validates after finishing successfully the embed', async function (assert) {
        // when
        await triggerEvent('.embed__iframe', 'message', {
          data: { answer: 'custom answer from embed', validity: '', from: 'pix' },
          origin: 'https://epreuves.pix.fr',
        });

        // then
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));
        assert.strictEqual(currentURL(), `/assessments/${assessment.id}/challenges/2`);
      });

      test('should display custom alert box when user validates without respecting embed validation', async function (assert) {
        // given
        await triggerEvent('.embed__iframe', 'message', {
          data: { answer: '', validity: 'C’est l’embed qui décide quand vous pouvez valider.', from: 'pix' },
          origin: 'https://epreuves.pix.fr',
        });

        // when
        assert.dom('.challenge-response__alert').doesNotExist();
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.dom('.challenge-response__alert[role="alert"]').exists();
        assert.dom('.challenge-response__alert').hasText('C’est l’embed qui décide quand vous pouvez valider.');
      });
    });

    module('When challenge is an embed (without autoreply)', function (hooks) {
      let screen;

      hooks.beforeEach(async function () {
        // given
        this.server.create('challenge', 'forCompetenceEvaluation', 'QROC', 'withEmbed');

        // when
        screen = await visit(`/assessments/${assessment.id}/challenges/0`);
        await click(screen.getByLabelText('Je passe et je vais à la prochaine question'));
      });

      test('should display the alert box when user validates without successfully answering', async function (assert) {
        // when
        await triggerEvent('.embed__iframe', 'message', {
          data: 'custom answer from embed',
          origin: 'https://epreuves.pix.fr',
        });

        // then
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));
        assert
          .dom('.challenge-response__alert')
          .hasText('Pour valider, veuillez remplir le champ texte. Sinon, passez.');
      });
    });

    module('When challenge is not already answered', function (hooks) {
      let screen;

      hooks.beforeEach(async function () {
        // when
        screen = await visit(`/assessments/${assessment.id}/challenges/0`);
      });

      test('should render challenge information and question', function (assert) {
        // then
        assert.ok(screen.getByText(qrocChallenge.instruction));
        assert.ok(screen.getByLabelText('Entrez le prénom de B. Gates :'));
        assert.ok(screen.getByPlaceholderText('prénom'));
        assert.dom('.challenge-response__alert').doesNotExist();
      });

      test('should display the alert box if user validates without write an answer in input', async function (assert) {
        // when
        await fillIn('input[data-uid="qroc-proposal-uid"]', '');
        assert.dom('.challenge-response__alert').doesNotExist();
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.dom('.challenge-response__alert[role="alert"]').exists();
        assert
          .dom('.challenge-response__alert')
          .hasText('Pour valider, veuillez remplir le champ texte. Sinon, passez.');
      });

      test('should hide the alert error after the user interact with input text', async function (assert) {
        // given
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // when
        await triggerEvent('input', 'keyup');
        await fillIn('input[data-uid="qroc-proposal-uid"]', 'Test');

        // then
        assert.dom('.challenge-response__alert').doesNotExist();
      });

      test('should go to checkpoint when user validated', async function (assert) {
        // when
        await fillIn('input[data-uid="qroc-proposal-uid"]', 'Test');
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.ok(currentURL().includes(`/assessments/${assessment.id}/checkpoint`));
      });
    });

    module('When challenge is already answered', function (hooks) {
      let screen;

      hooks.beforeEach(async function () {
        // given
        this.server.create('answer', {
          value: 'Reponse',
          result: 'ko',
          assessment,
          challenge: qrocChallenge,
        });

        // when
        screen = await visit(`/assessments/${assessment.id}/challenges/0`);
      });

      test('should set the input value with the current answer and propose to continue', async function (assert) {
        // then
        assert.dom('.challenge-response__proposal').hasValue('Reponse');

        assert.ok(screen.queryByRole('button', { name: 'Poursuivre' }));
        assert.dom(screen.queryByLabelText('Je passe et je vais à la prochaine question')).doesNotExist();
        assert.dom(screen.queryByLabelText('Je valide et je vais à la prochaine question')).doesNotExist();
      });
    });

    module('When challenge is already answered and user wants to see answers', function (hooks) {
      let correction, tutorial, learningMoreTutorial;
      hooks.beforeEach(async function () {
        // given
        tutorial = this.server.create('tutorial');
        learningMoreTutorial = this.server.create('tutorial');
        correction = this.server.create('correction', {
          solution: 'Mangue',
          hint: 'Manger des fruits',
          tutorials: [tutorial],
          learningMoreTutorials: [learningMoreTutorial],
        });
        this.server.create('answer', {
          value: 'Banane',
          result: 'ko',
          assessmentId: assessment.id,
          challengeId: qrocChallenge.id,
          correction,
        });

        // when
        await visit(`/assessments/${assessment.id}/checkpoint`);
      });

      test('should show the result of previous challenge in checkpoint', async function (assert) {
        // then
        const screen = await getScreen();
        assert.dom(screen.getByRole('heading', { level: 3 })).includesText('Mauvaise réponse');
        assert.dom(screen.getByText(qrocChallenge.instruction)).exists();
        assert.dom(screen.getByRole('button', { name: 'Voir les réponses et les tutos' })).exists();
      });

      test('should show details of challenge result in pop-in, with tutorials and feedbacks', async function (assert) {
        // when
        await clickByName('Voir les réponses et les tutos');

        // then
        assert.dom('.challenge-statement-instruction__text').hasText(qrocChallenge.instruction);

        assert.dom('.comparison-window-solution__text').hasText('Mangue');
        assert.dom('.correction-qroc-box-answer').hasClass('correction-qroc-box-answer--wrong');
        assert.dom('.correction-qroc-box-answer--input').hasValue('Banane');
        assert.dom('.tutorial-panel__hint-container').includesText(correction.hint);

        const tutorialToSuccess = findAll('.tutorial-panel__tutorials-container .tutorial-card')[0];
        const tutorialToLearnMore = findAll('.learning-more-panel__list-container .tutorial-card')[0];

        assert.ok(tutorialToSuccess.textContent.includes(tutorial.title));
        assert.ok(tutorialToLearnMore.textContent.includes(learningMoreTutorial.title));
        assert
          .dom(getScreen().getByRole('heading', { name: 'Signaler un problème avec la question', level: 2 }))
          .exists();
      });
    });

    module('When there is two challenges with download file', function (hooks) {
      let qrocWithFile1Challenge, qrocWithFile2Challenge;

      hooks.beforeEach(async function () {
        qrocWithFile1Challenge = this.server.create('challenge', 'forDemo', 'QROCwithFile1');
        qrocWithFile2Challenge = this.server.create('challenge', 'forDemo', 'QROCwithFile2');
        assessment = this.server.create('assessment', 'ofDemoType', { nextChallenge: qrocWithFile1Challenge });

        await visit(`/assessments/${assessment.id}/challenges/0`);
      });

      test('should display the correct challenge for first one', async function (assert) {
        assert.dom('.challenge-statement-instruction__text').hasText(qrocWithFile1Challenge.instruction);
        assert.dom('.challenge-statement__action-link').hasAttribute('href', qrocWithFile1Challenge.attachments[0]);

        await click('#attachment1');
        assert.dom('.challenge-statement__action-link').hasAttribute('href', qrocWithFile1Challenge.attachments[1]);
      });

      test('should display the error alert if the users tries to validate an empty answer', async function (assert) {
        await clickByName('Je passe et je vais à la prochaine question');

        assert.strictEqual(currentURL(), `/assessments/${assessment.id}/challenges/1`);
        assert.dom('.challenge-statement-instruction__text').hasText(qrocWithFile2Challenge.instruction);
        assert.dom('.challenge-statement__action-link').hasAttribute('href', qrocWithFile2Challenge.attachments[0]);

        await click('#attachment1');
        assert.dom('.challenge-statement__action-link').hasAttribute('href', qrocWithFile2Challenge.attachments[1]);
      });
    });
  });

  module('with text-area format', function (hooks) {
    hooks.beforeEach(async function () {
      qrocChallenge = this.server.create('challenge', 'forCompetenceEvaluation', 'QROC', 'withTextArea');
      assessment = this.server.create('assessment', 'ofCompetenceEvaluationType', { nextChallenge: qrocChallenge });
    });

    module('When challenge is not already answered', function (hooks) {
      let screen;

      hooks.beforeEach(async function () {
        // when
        screen = await visit(`/assessments/${assessment.id}/challenges/0`);
      });

      test('should render challenge information and question', function (assert) {
        // then
        assert.ok(screen.getByText(qrocChallenge.instruction));
        assert.ok(screen.getByLabelText('Entrez le prénom de B. Gates :'));
        assert.ok(screen.getByPlaceholderText('prénom'));
        assert.dom('.challenge-response__alert').doesNotExist();
      });

      test('should display the alert box if user validates without write an answer in input', async function (assert) {
        // when
        await fillIn('textarea[data-uid="qroc-proposal-uid"]', '');
        assert.dom('.challenge-response__alert').doesNotExist();
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.dom('.challenge-response__alert[role="alert"]').exists();
        assert
          .dom('.challenge-response__alert')
          .hasText('Pour valider, veuillez remplir le champ texte. Sinon, passez.');
      });

      test('should hide the alert error after the user interact with input text', async function (assert) {
        // given
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // when
        await triggerEvent('textarea', 'keyup');
        await fillIn('textarea[data-uid="qroc-proposal-uid"]', 'Test');

        // then
        assert.dom('.challenge-response__alert').doesNotExist();
      });

      test('should go to checkpoint when user validated', async function (assert) {
        // when
        await fillIn('textarea[data-uid="qroc-proposal-uid"]', 'Test');
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.ok(currentURL().includes(`/assessments/${assessment.id}/checkpoint`));
      });
    });

    module('When challenge is already answered and user wants to see answers', function (hooks) {
      let correction, tutorial, learningMoreTutorial;
      hooks.beforeEach(async function () {
        // given
        tutorial = this.server.create('tutorial');
        learningMoreTutorial = this.server.create('tutorial');
        correction = this.server.create('correction', {
          solution: 'Mangue',
          hint: 'Manger des fruits',
          tutorials: [tutorial],
          learningMoreTutorials: [learningMoreTutorial],
        });
        this.server.create('answer', {
          value: 'Banane',
          result: 'ko',
          assessmentId: assessment.id,
          challengeId: qrocChallenge.id,
          correction,
        });

        // when
        await visit(`/assessments/${assessment.id}/checkpoint`);
      });

      test('should show the result of previous challenge in checkpoint', async function (assert) {
        // then
        const screen = await getScreen();
        assert.dom(screen.getByRole('heading', { level: 3 })).includesText('Mauvaise réponse');
        assert.dom(screen.getByText(qrocChallenge.instruction)).exists();
        assert.dom(screen.getByRole('button', { name: 'Voir les réponses et les tutos' })).exists();
      });

      test('should show details of challenge result in pop-in, with tutorials and feedbacks', async function (assert) {
        // when
        await clickByName('Voir les réponses et les tutos');

        // then
        assert.dom('.challenge-statement-instruction__text').hasText(qrocChallenge.instruction);

        assert.dom('.comparison-window-solution__text').hasText('Mangue');
        assert.dom('.correction-qroc-box-answer').hasClass('correction-qroc-box-answer--wrong');
        assert.dom('.correction-qroc-box-answer--paragraph').hasValue('Banane');
        assert.dom('.tutorial-panel__hint-container').includesText(correction.hint);

        const tutorialToSuccess = findAll('.tutorial-panel__tutorials-container .tutorial-card')[0];
        const tutorialToLearnMore = findAll('.learning-more-panel__list-container .tutorial-card')[0];

        assert.ok(tutorialToSuccess.textContent.includes(tutorial.title));
        assert.ok(tutorialToLearnMore.textContent.includes(learningMoreTutorial.title));
        assert
          .dom(getScreen().getByRole('heading', { name: 'Signaler un problème avec la question', level: 2 }))
          .exists();
      });
    });
  });

  module('with select format', function (hooks) {
    hooks.beforeEach(async function () {
      qrocChallenge = this.server.create('challenge', 'forCompetenceEvaluation', 'QROCWithSelect');
      assessment = this.server.create('assessment', 'ofCompetenceEvaluationType', { nextChallenge: qrocChallenge });
    });

    module('When challenge is not already answered', function () {
      test('should render challenge information and question', async function (assert) {
        // given
        const screen = await visit(`/assessments/${assessment.id}/challenges/0`);

        // then
        assert.ok(screen.getByText(qrocChallenge.instruction));
        assert.ok(screen.getByText(/Select:/, { exact: false, selector: 'label' }));
        assert.ok(screen.getByRole('button', { name: /Select:/ }));
        assert.dom('.challenge-response__alert').doesNotExist();
      });

      test('should allow selecting a value', async function (assert) {
        // given
        const screen = await visit(`/assessments/${assessment.id}/challenges/0`);
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // when
        await click(screen.getByRole('button', { name: /Select:/ }));
        await screen.findByRole('listbox');
        await click(screen.getByRole('option', { name: 'mango' }));

        // then
        assert.dom('.pix-select-button').hasText('mango');
      });

      test('should hide the alert error after the user interact with input text', async function (assert) {
        // given
        const screen = await visit(`/assessments/${assessment.id}/challenges/0`);
        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));
        assert.dom('.challenge-response__alert[role="alert"]').exists();

        // when
        await click(screen.getByRole('button', { name: /Select:/ }));
        await screen.findByRole('listbox');
        await click(screen.getByRole('option', { name: 'mango' }));

        // then
        assert.dom('.challenge-response__alert').doesNotExist();
      });

      test('should go to checkpoint when user validated', async function (assert) {
        // given
        const screen = await visit(`/assessments/${assessment.id}/challenges/0`);

        // when
        await click(screen.getByRole('button', { name: /Select:/ }));
        await screen.findByRole('listbox');
        await click(screen.getByRole('option', { name: 'mango' }));

        await click(screen.getByLabelText('Je valide et je vais à la prochaine question'));

        // then
        assert.ok(currentURL().includes(`/assessments/${assessment.id}/checkpoint`));
      });
    });

    module('When challenge is already answered and user wants to see answers', function (hooks) {
      let correction, tutorial, learningMoreTutorial;
      hooks.beforeEach(async function () {
        // given
        tutorial = this.server.create('tutorial');
        learningMoreTutorial = this.server.create('tutorial');
        correction = this.server.create('correction', {
          solution: 'Mangue',
          hint: 'Manger des fruits',
          tutorials: [tutorial],
          learningMoreTutorials: [learningMoreTutorial],
        });
        this.server.create('answer', {
          value: 'Banane',
          result: 'ko',
          assessmentId: assessment.id,
          challengeId: qrocChallenge.id,
          correction,
        });

        // when
        await visit(`/assessments/${assessment.id}/checkpoint`);
      });

      test('should show the result of previous challenge in checkpoint', async function (assert) {
        // then
        const screen = await getScreen();
        assert.dom(screen.getByRole('heading', { level: 3 })).includesText('Mauvaise réponse');
        assert.dom(screen.getByText(qrocChallenge.instruction)).exists();
        assert.dom(screen.getByRole('button', { name: 'Voir les réponses et les tutos' })).exists();
      });

      test('should show details of challenge result in pop-in, with tutorials and feedbacks', async function (assert) {
        // when
        await clickByName('Voir les réponses et les tutos');

        // then
        assert.dom('.challenge-statement-instruction__text').hasText(qrocChallenge.instruction);

        assert.dom('.comparison-window-solution__text').hasText('Mangue');
        assert.dom('.correction-qroc-box-answer').hasClass('correction-qroc-box-answer--wrong');
        assert.dom('.correction-qroc-box-answer--input').hasValue('Banane');
        assert.dom('.tutorial-panel__hint-container').includesText(correction.hint);

        const tutorialToSuccess = findAll('.tutorial-panel__tutorials-container .tutorial-card')[0];
        const tutorialToLearnMore = findAll('.learning-more-panel__list-container .tutorial-card')[0];

        assert.ok(tutorialToSuccess.textContent.includes(tutorial.title));
        assert.ok(tutorialToLearnMore.textContent.includes(learningMoreTutorial.title));

        assert
          .dom(getScreen().getByRole('heading', { name: 'Signaler un problème avec la question', level: 2 }))
          .exists();
      });
    });
  });
});
