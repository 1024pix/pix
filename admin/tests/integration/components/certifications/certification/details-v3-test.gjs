import { render } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import { fireEvent, within } from '@testing-library/dom';
import DetailsV3 from 'pix-admin/components/certifications/certification/details-v3';
import { t } from 'pix-admin/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

const answers = [
  {
    id: '1',
    questionNumber: '1',
    answerStatus: 'ok',
    answerStatusName: 'OK',
    validatedLiveAlert: false,
    answeredAt: new Date('2020-01-01T17:10:00Z'),
    competenceName: 'Aiguiser les couteaux',
    competenceIndex: '1.1',
    skillName: '@rec123',
  },
  {
    id: '2',
    questionNumber: '2',
    answerStatus: 'ko',
    answerStatusName: 'KO',
    validatedLiveAlert: false,
    answeredAt: new Date('2020-01-01T17:11:00Z'),
    competenceName: 'Lancer les couteaux',
    competenceIndex: '1.2',
    skillName: '@rec124',
  },
  {
    id: '3',
    questionNumber: '[3]',
    answerStatus: null,
    answerStatusName: 'Signalement validé',
    validatedLiveAlert: true,
    answeredAt: new Date('2020-01-01T17:12:00Z'),
    competenceName: 'Tester les couteaux',
    competenceIndex: '1.4',
    skillName: '@rec125',
  },
  {
    id: '4',
    questionNumber: '3',
    answerStatus: 'aband',
    answerStatusName: 'Abandonnée',
    validatedLiveAlert: false,
    answeredAt: new Date('2020-01-01T17:13:00Z'),
    competenceName: 'Forger les couteaux',
    competenceIndex: '1.3',
    skillName: '@rec124',
  },
  {
    id: '5',
    questionNumber: '4',
    answerStatus: 'timedout',
    answerStatusName: 'Temps écoulé',
    validatedLiveAlert: false,
    answeredAt: new Date('2020-01-01T17:13:00Z'),
    competenceName: 'Réparer les couteaux',
    competenceIndex: '1.3',
    skillName: '@rec124',
  },
  {
    id: '6',
    questionNumber: '5',
    answerStatus: 'focusedOut',
    answerStatusName: 'Focus out',
    validatedLiveAlert: false,
    answeredAt: new Date('2020-01-01T17:13:00Z'),
    competenceName: 'Concevoir les couteaux',
    competenceIndex: '1.3',
    skillName: '@rec124',
  },
  {
    id: '8',
    questionNumber: '7',
    answerStatus: 'unimplemented',
    answerStatusName: 'Non implémentée',
    validatedLiveAlert: false,
    answeredAt: new Date('2020-01-01T17:13:00Z'),
    competenceName: 'Aiguiser les couteaux',
    competenceIndex: '1.3',
    skillName: '@rec124',
  },
];

module('Integration | Component | Certifications | certification > details v3', function (hooks) {
  setupIntlRenderingTest(hooks);
  let store;
  let intl;

  hooks.beforeEach(function () {
    store = this.owner.lookup('service:store');
    intl = this.owner.lookup('service:intl');
  });

  module('#display', function () {
    module('certification "general informations" section', function (hooks) {
      let certificationChallengesForAdministration;
      let certificationCourseDetailsRecord;

      hooks.beforeEach(function () {
        certificationChallengesForAdministration = [
          store.createRecord('certification-challenges-for-administration', {
            validatedLiveAlert: false,
            answeredAt: null,
          }),
        ];

        certificationCourseDetailsRecord = {
          certificationChallengesForAdministration,
          store,
          params: {
            certificationCourseId: 123456,

            createdAt: new Date('2023-01-13T08:00:00Z'),
            assessmentResultStatus: 'validated',
          },
        };
      });

      test('should display the title, the creation date and the pix score', async function (assert) {
        // given
        const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

        // when
        const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

        const creationDate = await screen.getByLabelText('Créée le :').innerText;

        // then
        const pixScoreLabel = t('pages.certifications.certification.details.v3.general-informations.labels.result');

        assert
          .dom(
            screen.getByRole('heading', {
              name: 'Certification Pix Cœur N°123456',
              level: 2,
            }),
          )
          .exists();
        assert.dom(screen.getByLabelText(`${pixScoreLabel} :`)).exists();
        assert.strictEqual(creationDate, intl.formatDate(model.createdAt, { format: 'long' }));
      });

      module('when the certification is valid', function () {
        test('should display the validated assessment result status with the right color', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const assessmentResultStatusElement = screen.getByText(
            t('pages.certifications.certification.details.v3.assessment-result-status.validated'),
          );

          assert.dom(assessmentResultStatusElement).exists();
          assert.true(assessmentResultStatusElement.classList.contains('pix-tag--success'));
        });

        test('should display the date of last answer', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const lastAnswerAtLabel = t(
            'pages.certifications.certification.details.v3.general-informations.labels.last-answer-at',
          );
          assert
            .dom(screen.getByLabelText(`${lastAnswerAtLabel} :`))
            .containsText(intl.formatDate(new Date('2023-01-13T09:05:00Z'), { format: 'long' }));
        });

        test('should display the certification duration', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const lastAnswerAtLabel = t(
            'pages.certifications.certification.details.v3.general-informations.labels.last-answer-at',
          );

          assert.dom(screen.getByLabelText(`${lastAnswerAtLabel} :`)).containsText('1h05');
        });

        [
          { maximumDuration: '1h05', maximumDurationInMs: 65 * 60 * 1000, expectedClass: 'pix-tag--success' },
          { maximumDuration: '1h04', maximumDurationInMs: 64 * 60 * 1000, expectedClass: 'pix-tag--error' },
        ].forEach(({ maximumDuration, maximumDurationInMs, expectedClass }) => {
          test(`should display a duration of 1h05 with ${expectedClass} when the maximum duration is ${maximumDuration}`, async function (assert) {
            // given
            certificationCourseDetailsRecord.params.maximumDurationInMs = maximumDurationInMs;
            const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

            // then
            assert.dom(screen.getByText('01h05')).hasClass(expectedClass);
          });
        });

        test('should NOT display the ended by info or the abort reason', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const endedAtLabel = t('pages.certifications.certification.details.v3.general-informations.labels.ended-by');

          const abortReasonLabel = t(
            'pages.certifications.certification.details.v3.general-informations.labels.abort-reason',
          );

          assert.strictEqual(screen.queryByText(`${endedAtLabel} :`), null);
          assert.strictEqual(screen.queryByText(`${abortReasonLabel} :`), null);
        });
      });

      module('when the certification is rejected', function (hooks) {
        hooks.beforeEach(function () {
          certificationCourseDetailsRecord = {
            certificationChallengesForAdministration,
            store,
            params: {
              certificationCourseId: 123456,

              createdAt: new Date('2023-01-13T08:00:00Z'),
              abortReason: 'candidate',
              assessmentResultStatus: 'rejected',
              assessmentState: 'endedDueToFinalization',
            },
          };
        });

        test('should display the rejected assessment result status with the right color', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const assessmentResultStatusElement = screen.getByText(
            t('pages.certifications.certification.details.v3.assessment-result-status.rejected'),
          );

          assert.dom(assessmentResultStatusElement).exists();
          assert.true(assessmentResultStatusElement.classList.contains('pix-tag--error'));
        });

        test('should display the date of last answer', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const lastAnswerAtLabel = t(
            'pages.certifications.certification.details.v3.general-informations.labels.last-answer-at',
          );

          assert.dom(screen.getByText(`${lastAnswerAtLabel} :`)).exists();
        });

        test('should display the ended by info or the abort reason', async function (assert) {
          // given
          const model = createCertificationCourseDetailsRecord(certificationCourseDetailsRecord);

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const endedAtLabel = t('pages.certifications.certification.details.v3.general-informations.labels.ended-by');

          const abortReasonLabel = t(
            'pages.certifications.certification.details.v3.general-informations.labels.abort-reason',
          );
          const abortReasonTranslation = t('pages.certifications.certification.details.v3.abort-reason.candidate');
          const abortReasonElement = screen.getByLabelText(`${abortReasonLabel} :`);

          assert.dom(screen.getByLabelText(`${endedAtLabel} :`)).exists();
          assert.strictEqual(abortReasonElement.innerText, abortReasonTranslation);
        });
      });

      module('when the certification is not completed by the candidate', function () {
        module('when the session if finalized', function () {
          test('should display the latest challenge creation date as completion time', async function (assert) {
            // given
            const certificationChallenges = [
              store.createRecord('certification-challenges-for-administration', {
                createdAt: new Date('2023-01-13T08:05:00Z'),
              }),
            ];

            const model = await store.createRecord('v3-certification-course-details-for-administration', {
              assessmentState: 'endedDueToFinalization',

              endedAt: new Date('2023-01-13T08:05:00Z'),
              lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
              assessmentResultStatus: 'rejected',
              numberOfChallenges: 1,
              certificationChallengesForAdministration: certificationChallenges,
            });

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

            // then
            assert.dom(screen.getByText('Dernière réponse le :')).exists();
            assert
              .dom(screen.getByText(intl.formatDate(new Date('2023-01-13T08:05:00Z'), { format: 'long' })))
              .exists();
          });
          test('should display the session finalized tooltip', async function (assert) {
            // given
            const certificationChallenges = [
              store.createRecord('certification-challenges-for-administration', {
                createdAt: new Date('2023-01-13T08:05:00Z'),
              }),
            ];

            const model = await store.createRecord('v3-certification-course-details-for-administration', {
              assessmentState: 'endedDueToFinalization',

              endedAt: new Date('2023-01-13T08:05:00Z'),
              lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
              assessmentResultStatus: 'rejected',
              numberOfChallenges: 1,
              certificationChallengesForAdministration: certificationChallenges,
            });

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

            // then
            const tooltipTrigger = screen.getByText(
              intl.formatDate(new Date('2023-01-13T08:05:00Z'), { format: 'long' }),
            );

            fireEvent.mouseOver(tooltipTrigger);

            assert
              .dom(screen.getByText('Date et heure d’affichage de la dernière question proposée au candidat.'))
              .exists();
          });
        });

        module('when the session if ended by the invigilator', function () {
          test('should display the latest challenge creation date as completion time', async function (assert) {
            // given
            const certificationChallenges = [
              store.createRecord('certification-challenges-for-administration', {
                createdAt: new Date('2023-01-13T08:05:00Z'),
              }),
            ];

            const model = await store.createRecord('v3-certification-course-details-for-administration', {
              assessmentState: 'endedByInvigilator',

              endedAt: new Date('2023-01-13T08:05:00Z'),
              lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
              assessmentResultStatus: 'rejected',
              numberOfChallenges: 1,
              certificationChallengesForAdministration: certificationChallenges,
            });

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

            // then
            assert.dom(screen.getByText('Dernière réponse le :')).exists();
            assert
              .dom(screen.getByText(intl.formatDate(new Date('2023-01-13T08:05:00Z'), { format: 'long' })))
              .exists();
          });
          test('should display the ended by invigilator tooltip', async function (assert) {
            // given
            const certificationChallenges = [
              store.createRecord('certification-challenges-for-administration', {
                createdAt: new Date('2023-01-13T08:05:00Z'),
              }),
            ];

            const model = await store.createRecord('v3-certification-course-details-for-administration', {
              assessmentState: 'endedByInvigilator',

              endedAt: new Date('2023-01-13T08:05:00Z'),
              lastAnswerAt: new Date('2023-01-13T08:05:00Z'),
              assessmentResultStatus: 'rejected',
              numberOfChallenges: 1,
              certificationChallengesForAdministration: certificationChallenges,
            });

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);
            fireEvent.mouseOver(
              screen.getByText(intl.formatDate(new Date('2023-01-13T08:05:00Z'), { format: 'long' })),
            );

            // then
            assert
              .dom(
                screen.getByText('Date et heure à laquelle le test de certification a été terminé par le surveillant.'),
              )
              .exists();
          });
        });
      });
    });

    module('certification "more informations" section', function () {
      test('displays the certification more informations section with the right info', async function (assert) {
        // given
        const certificationChallengesForAdministration = createChallengesForAdministration(
          ['ok', 'ok', 'ok', 'ok', 'ko', 'ko', 'ko', 'aband', 'aband', null],
          store,
        );
        const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

        // when
        const screen = await render(<template><DetailsV3 @details={{model}} /></template>);
        const expected = [
          {
            term: 'Nombre de question répondues / Nombre total de questions',
            definition: '9/15',
          },
          {
            term: 'Nombre de question OK :',
            definition: '4',
          },
          {
            term: 'Nombre de question KO :',
            definition: '3',
          },
          {
            term: 'Nombre de question abandonnées :',
            definition: '2',
          },
          {
            term: 'Nombre de problèmes techniques validés :',
            definition: '1',
          },
        ];

        const list = screen.getByRole('list', {
          name: t('pages.certifications.certification.details.v3.more-informations.title'),
        });
        const terms = within(list).getAllByRole('term');
        const definitions = within(list).getAllByRole('definition');
        const result = terms.map((term, i) => ({ term: term.innerText, definition: definitions[i].innerText }));

        // then
        assert.deepEqual(expected, result);
      });
    });

    module('questions list', function () {
      test('displays links to challenge info', async function (assert) {
        // given
        const certificationChallengesForAdministration = [
          store.createRecord('certification-challenges-for-administration', {
            id: 'rec1234',
            answerStatus: 'ok',
            validatedLiveAlert: null,
          }),
        ];
        const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

        // when
        const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

        // then
        assert
          .dom(
            screen.getByRole('link', {
              name: 'Lien vers les informations de la question (Ouverture dans une nouvelle fenêtre)',
            }),
          )
          .hasAttribute('href', 'https://editor.pix.fr/challenge/rec1234');
      });

      test('displays the table with every questions asked during certification', async function (assert) {
        // given
        const certificationChallengesForAdministration = createDetailedAnswers(answers, store);
        const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

        // when
        const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

        // then
        assert.dom(screen.getByRole('heading', { name: 'Liste des questions' })).exists();

        const linesWithResults = screen.getAllByRole('row').slice(1);
        assert.strictEqual(linesWithResults.length, answers.length);

        const result = [];

        linesWithResults.forEach((lineElement) => {
          const line = _getAllCellsButAction(lineElement);
          result.push(line.map((cell) => cell.innerText));
        });

        const expected = answers.map((answer) => [
          answer.questionNumber,
          intl.formatTime(answer.answeredAt, { format: 'long' }),
          answer.answerStatusName,
          `${answer.competenceIndex} ${answer.competenceName}`,
          answer.skillName,
          `${answer.id.toString()}`,
        ]);
        assert.deepEqual(expected, result);
      });

      module('when the candidate answers several questions', function () {
        module('when the candidate gives an answer to the question', function () {
          test('displays the modal with the candidate answer on icon click', async function (assert) {
            // given
            const store = this.owner.lookup('service:store');
            const model = store.createRecord('v3-certification-course-details-for-administration', {
              certificationChallengesForAdministration: createChallengesForAdministration(['ok', 'ko'], store),
            });

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

            const modalButtons = screen.getAllByRole('button', { name: 'Afficher la réponse du candidat' });
            await click(modalButtons[0]);

            // then
            const modal = within(await screen.findByRole('dialog'));
            assert.dom(modal.getByRole('heading', { name: 'Réponse question 1' })).exists();
            assert.dom(screen.getByText('Réponse 1')).exists();
          });
        });

        module('when the candidate skips the question', function () {
          test('does not display the answer icon', async function (assert) {
            // given
            const store = this.owner.lookup('service:store');
            const model = store.createRecord('v3-certification-course-details-for-administration', {
              certificationChallengesForAdministration: [
                store.createRecord('certification-challenges-for-administration', {
                  id: '1',
                  questionNumber: 1,
                  answerStatus: 'aband',
                }),
              ],
            });

            // when
            const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

            // then
            assert.dom(screen.queryByRole('button', { name: 'Afficher la réponse du candidat' })).doesNotExist();
          });
        });
      });

      test('should not display the issue report button', async function (assert) {
        // given
        const certificationChallengesForAdministration = createChallengesForAdministration(['ok'], store);
        const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

        // when
        const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

        // then
        assert.dom(screen.queryByRole('button', { name: 'Afficher le signalement de la question' })).doesNotExist();
      });

      module('when there is a reported question (question without an answer)', function () {
        test('should not display the response button', async function (assert) {
          // given
          const certificationChallengesForAdministration = createChallengesForAdministration([null], store);
          const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          assert.dom(screen.queryByRole('button', { name: 'Afficher la réponse du candidat' })).doesNotExist();
        });

        test('displays the modal with the issue report subcategory', async function (assert) {
          // given
          const certificationChallengesForAdministration = createChallengesForAdministration(['ok', null], store);
          const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          const modalButton = screen.getByRole('button', { name: 'Afficher le signalement de la question' });
          await click(modalButton);

          // then
          const modal = within(await screen.findByRole('dialog'));
          assert.dom(modal.getByRole('heading', { name: 'Signalement question 2' })).exists();
          assert.dom(screen.getByText('E5')).exists();
          assert
            .dom(
              screen.getByText(
                "Le site est bloqué par les restrictions réseau de l'établissement (réseaux sociaux par ex.)",
              ),
            )
            .exists();
        });
      });

      module('when the candidate does not finish the session', function () {
        test('should not display a tag and a response icon in the last question line', async function (assert) {
          // given
          const certificationChallengesForAdministration = [
            store.createRecord('certification-challenges-for-administration', {
              validatedLiveAlert: false,
              answeredAt: null,
              answerStatus: null,
            }),
          ];
          const model = createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store });

          // when
          const screen = await render(<template><DetailsV3 @details={{model}} /></template>);

          // then
          const detailTable = screen.getByRole('table');
          const statusCellIndex = within(detailTable).getByRole('columnheader', { name: 'Statut' }).cellIndex;
          const lastQuestionDetail = within(detailTable).getAllByRole('row').at(-1);
          const lastQuestionStatus = within(lastQuestionDetail).getAllByRole('cell')[statusCellIndex - 1].innerText;
          assert.strictEqual(lastQuestionStatus, '-');
          assert.dom(screen.queryByRole('button', { name: 'Afficher la réponse du candidat' })).doesNotExist();
        });
      });
    });
  });
});

function createCertificationCourseDetailsRecord({ certificationChallengesForAdministration, store, params }) {
  return store.createRecord('v3-certification-course-details-for-administration', {
    assessmentState: 'completed',
    lastAnswerAt: new Date('2023-01-13T09:05:00Z'),
    maximumDurationInMs: 105 * 60 * 1000,
    assessmentResultStatus: 'validated',
    numberOfChallenges: 15,
    certificationFramework: 'CORE',
    reachedResultKey: 'CORE.5',
    certificationChallengesForAdministration,
    ...params,
  });
}

function createChallengesForAdministration(answerStatuses, store) {
  return answerStatuses.map((answerStatus, index) =>
    store.createRecord('certification-challenges-for-administration', {
      id: String(index),
      questionNumber: index + 1,
      answerStatus,
      answerValue: answerStatus ? `Réponse ${index + 1}` : null,
      validatedLiveAlert: !answerStatus ? { id: String(index + 10), issueReportSubcategory: 'WEBSITE_BLOCKED' } : false,
    }),
  );
}

function createDetailedAnswers(answers, store) {
  return answers.map((answer) => store.createRecord('certification-challenges-for-administration', answer));
}

function _getAllCellsButAction(lineElement) {
  const line = within(lineElement).getAllByRole('cell');
  line.splice(-1);
  return line;
}
