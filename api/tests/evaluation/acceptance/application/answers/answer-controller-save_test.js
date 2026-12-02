import { expect } from 'chai';

import {
  CRITERION_COMPARISONS,
  REQUIREMENT_COMPARISONS,
  REQUIREMENT_TYPES,
} from '../../../../../src/quest/domain/models/quests/entities/Quest.js';
import { Assessment } from '../../../../../src/shared/domain/models/Assessment.js';
import { ENGLISH_SPOKEN, FRENCH_FRANCE } from '../../../../../src/shared/domain/services/locale-service.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import {
  generateAuthenticatedUserRequestHeaders,
  generateInjectOptions,
} from '../../../../tooling/test-utils/http-server.js';
import { useFeatureToggle } from '../../../../tooling/test-utils/use-feature-toggle.js';

describe('Acceptance | Controller | answer-controller-save', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('POST /api/answers', function () {
    let userId;
    let insertedAssessmentId;
    let postAnswersOptionsPayload;
    let postAnswersOptions;
    let promise;
    const correctAnswer = 'correct';
    const challengeId = 'a_challenge_id';
    const competenceId = 'recCompetence';

    beforeEach(async function () {
      const assessment = databaseBuilder.factory.buildAssessment({
        type: Assessment.types.COMPETENCE_EVALUATION,
        state: Assessment.states.STARTED,
        competenceId: competenceId,
      });
      insertedAssessmentId = assessment.id;
      userId = assessment.userId;

      await databaseBuilder.commit();
    });

    context('when the user is linked to the assessment', function () {
      beforeEach(async function () {
        // given
        const learningContent = {
          areas: [{ id: 'recArea1', competenceIds: ['recCompetence'] }],
          competences: [
            {
              id: competenceId,
              areaId: 'recArea1',
              skillIds: ['recSkill1'],
              origin: 'Pix',
              name_i18n: {
                fr: 'Nom de la competence FR',
                en: 'Nom de la competence EN',
              },
              statue: 'active',
            },
          ],
          skills: [
            {
              id: 'recSkill1',
              name: '@recArea1_Competence1_Tube1_Skill1',
              status: 'actif',
              competenceId: competenceId,
              pixValue: '5',
            },
          ],
          challenges: [
            {
              id: challengeId,
              competenceId: competenceId,
              skillId: 'recSkill1',
              status: 'validé',
              solution: correctAnswer,
              proposals: '${a}',
              locales: ['fr-fr'],
              type: 'QROC',
            },
          ],
        };
        databaseBuilder.factory.learningContent.build(learningContent);
        await databaseBuilder.commit();

        postAnswersOptionsPayload = {
          data: {
            type: 'answers',
            attributes: {
              value: correctAnswer,
            },
            relationships: {
              assessment: {
                data: {
                  type: 'assessments',
                  id: insertedAssessmentId,
                },
              },
              challenge: {
                data: {
                  type: 'challenges',
                  id: challengeId,
                },
              },
            },
          },
        };
        postAnswersOptions = {
          method: 'POST',
          url: '/api/answers',
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: postAnswersOptionsPayload,
        };
      });

      it('should return 201 HTTP status code', async function () {
        // when
        const response = await server.inject(postAnswersOptions);

        // then
        expect(response.statusCode).to.equal(201);
      });

      it('should return application/json', async function () {
        // when
        const response = await server.inject(postAnswersOptions);

        // then
        const contentType = response.headers['content-type'];
        expect(contentType).to.contain('application/json');
      });

      it('should add a new answer into the database', async function () {
        // when
        await server.inject(postAnswersOptions);

        // then          .
        const { count } = await knex('answers').count().first();
        expect(count).to.equal(1);
      });

      it('should add a new answer with timeSpent into the database', async function () {
        // when
        const response = await server.inject(postAnswersOptions);

        // then
        const answer = response.result.data;
        const { timeSpent } = await knex('answers').where({ id: answer.id }).first();
        expect(timeSpent).not.to.be.null;
      });

      it('should return persisted answer', async function () {
        // when
        const response = await server.inject(postAnswersOptions);

        // then
        const answer = response.result.data;
        const answerDB = await knex('answers').where({ id: answer.id }).first();
        expect(answerDB.id).to.be.a('number');
        expect(answerDB.value).to.equal(postAnswersOptions.payload.data.attributes.value);
        expect(answerDB.result).to.equal('ok');
        expect(answerDB.resultDetails).to.equal('null\n');
        expect(answerDB.assessmentId).to.equal(postAnswersOptions.payload.data.relationships.assessment.data.id);
        expect(answerDB.challengeId).to.equal(postAnswersOptions.payload.data.relationships.challenge.data.id);

        expect(answer.id).to.equal(answerDB.id.toString());
        expect(answer.id).to.equal(response.result.data.id.toString());
        expect(answer.attributes.value).to.equal(answerDB.value);
        expect(answer.attributes.result).to.equal(answerDB.result);
        expect(answer.attributes['result-details']).to.equal(answerDB.resultDetails);
        expect(answer.relationships.assessment.data.id).to.equal(answerDB.assessmentId.toString());
        expect(answer.relationships.challenge.data.id).to.equal(answerDB.challengeId);
      });

      [
        { locale: FRENCH_FRANCE, expectedCompetenceName: 'Nom de la competence FR' },
        { locale: ENGLISH_SPOKEN, expectedCompetenceName: 'Nom de la competence EN' },
      ].forEach((testCase) => {
        it(`should return competence name in locale=${testCase.locale} when user levelup`, async function () {
          // given
          databaseBuilder.factory.buildKnowledgeElement({
            earnedPix: 7,
            skillId: 'recSkill2',
            userId,
            competenceId: competenceId,
          });
          await databaseBuilder.commit();

          const options = generateInjectOptions({
            url: '/api/answers',
            method: 'POST',
            payload: postAnswersOptionsPayload,
            locale: testCase.locale,
            audience: 'https://app.pix.org',
            authorizationData: { userId },
          });

          // when
          const response = await server.inject(options);

          // then
          const levelup = response.result.included[0].attributes;

          expect(levelup['competence-name']).to.equal(testCase.expectedCompetenceName);
        });
      });

      describe('when there are quests', function () {
        beforeEach(async function () {
          await useFeatureToggle('isQuestEnabled', true);
        });

        it('should return 201 HTTP status code', async function () {
          // given
          const organizationId = databaseBuilder.factory.buildOrganization({ type: 'SCO' }).id;
          const { id: organizationLearnerId, userId } = databaseBuilder.factory.buildOrganizationLearner({
            organizationId,
          });
          const targetProfileId = databaseBuilder.factory.buildTargetProfile().id;
          const campaignId = databaseBuilder.factory.buildCampaign({
            targetProfileId,
          }).id;
          databaseBuilder.factory.buildCampaignParticipation({
            organizationLearnerId,
            userId,
            campaignId,
          });
          const rewardId = databaseBuilder.factory.buildAttestation().id;
          databaseBuilder.factory.buildQuest({
            rewardType: 'attestations',
            rewardId,
            eligibilityRequirements: [
              {
                requirement_type: REQUIREMENT_TYPES.OBJECT.ORGANIZATION,
                data: {
                  type: {
                    data: 'SCO',
                    comparison: CRITERION_COMPARISONS.EQUAL,
                  },
                },
                comparison: REQUIREMENT_COMPARISONS.ALL,
              },
              {
                requirement_type: REQUIREMENT_TYPES.COMPOSE,
                data: [
                  {
                    requirement_type: REQUIREMENT_TYPES.OBJECT.CAMPAIGN_PARTICIPATIONS,
                    data: {
                      targetProfileId: {
                        data: targetProfileId,
                        comparison: CRITERION_COMPARISONS.EQUAL,
                      },
                    },
                    comparison: REQUIREMENT_COMPARISONS.ALL,
                  },
                  {
                    requirement_type: REQUIREMENT_TYPES.OBJECT.CAMPAIGN_PARTICIPATIONS,
                    data: {
                      targetProfileId: {
                        data: targetProfileId + 8,
                        comparison: CRITERION_COMPARISONS.EQUAL,
                      },
                    },
                    comparison: REQUIREMENT_COMPARISONS.ALL,
                  },
                ],
                comparison: REQUIREMENT_COMPARISONS.ONE_OF,
              },
            ],
            successRequirements: [],
          });

          await databaseBuilder.commit();

          // when
          const response = await server.inject(postAnswersOptions);

          // then
          expect(response.statusCode).to.equal(201);
        });
      });
    });

    context('when the assessment is already ended', function () {
      [
        Assessment.states.COMPLETED,
        Assessment.states.ABORTED,
        Assessment.states.ENDED_BY_INVIGILATOR,
        Assessment.states.ENDED_DUE_TO_FINALIZATION,
        Assessment.states.ENDED_DUE_TO_DURATION_EXCEEDED,
      ].forEach((state) => {
        it(`should return a 409 HTTP status code and save nothing when the assessment is "${state}"`, async function () {
          // given
          const endedAssessment = databaseBuilder.factory.buildAssessment({
            type: Assessment.types.COMPETENCE_EVALUATION,
            state,
            competenceId,
            lastChallengeId: challengeId,
          });
          await databaseBuilder.commit();

          // when
          const response = await server.inject({
            method: 'POST',
            url: '/api/answers',
            headers: generateAuthenticatedUserRequestHeaders({ userId: endedAssessment.userId }),
            payload: {
              data: {
                type: 'answers',
                attributes: { value: correctAnswer },
                relationships: {
                  assessment: { data: { type: 'assessments', id: endedAssessment.id } },
                  challenge: { data: { type: 'challenges', id: challengeId } },
                },
              },
            },
          });

          // then
          expect(response.statusCode).to.equal(409);
          expect(response.result.errors[0].code).to.equal('ASSESSMENT_ENDED');
          const savedAnswers = await knex('answers').where({ assessmentId: endedAssessment.id });
          expect(savedAnswers).to.be.empty;
        });
      });
    });

    context('when user is not the user of the assessment', function () {
      beforeEach(function () {
        // given
        postAnswersOptions = {
          method: 'POST',
          url: '/api/answers',
          headers: generateAuthenticatedUserRequestHeaders({ userId: userId + 3 }),
          payload: {
            data: {
              type: 'answers',
              attributes: {
                value: 'not correct answer',
              },
              relationships: {
                assessment: {
                  data: {
                    type: 'assessments',
                    id: insertedAssessmentId,
                  },
                },
                challenge: {
                  data: {
                    type: 'challenges',
                    id: challengeId,
                  },
                },
              },
            },
          },
        };

        // when
        promise = server.inject(postAnswersOptions);
      });

      it('should return 403 HTTP status code', async function () {
        // when
        const response = await promise;

        // then
        expect(response.statusCode).to.equal(403);
      });
    });

    context('when the payload is empty', function () {
      beforeEach(function () {
        postAnswersOptions = {
          method: 'POST',
          url: '/api/answers',
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: {},
        };
        promise = server.inject(postAnswersOptions);
      });

      it('should return 400 HTTP status code', async function () {
        // when
        const response = await promise;

        // then
        expect(response.statusCode).to.equal(400);
      });
    });

    context('when the challenge relationship is null', function () {
      it('should return 400 HTTP status code', async function () {
        // given
        const options = {
          method: 'POST',
          url: '/api/answers',
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: {
            data: {
              type: 'answers',
              attributes: {
                value: correctAnswer,
                result: null,
                'result-details': null,
                timeout: null,
                'focused-out': false,
              },
              relationships: {
                assessment: { data: { type: 'assessments', id: insertedAssessmentId } },
                challenge: { data: null },
              },
            },
          },
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(400);
      });
    });

    context('when the answer is empty and has timed out', function () {
      beforeEach(async function () {
        // given
        const learningContent = {
          areas: [{ id: 'recArea1', competenceIds: ['recCompetence'] }],
          competences: [
            {
              id: 'recCompetence',
              areaId: 'recArea1',
              skillIds: ['recSkill1'],
              origin: 'Pix',
            },
          ],
          skills: [
            {
              id: 'recSkill1',
              name: '@recArea1_Competence1_Tube1_Skill1',
              status: 'actif',
              competenceId: 'recCompetence',
            },
          ],
          challenges: [
            {
              id: challengeId,
              competenceId: 'recCompetence',
              skillId: 'recSkill1',
              status: 'validé',
              solution: correctAnswer,
              locales: ['fr-fr'],
              proposals: '${a}',
              type: 'QROC',
            },
          ],
        };
        databaseBuilder.factory.learningContent.build(learningContent);
        await databaseBuilder.commit();

        postAnswersOptions = {
          method: 'POST',
          url: '/api/answers',
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: {
            data: {
              type: 'answers',
              attributes: {
                value: '',
                timeout: -1,
              },
              relationships: {
                assessment: {
                  data: {
                    type: 'assessments',
                    id: insertedAssessmentId,
                  },
                },
                challenge: {
                  data: {
                    type: 'challenges',
                    id: challengeId,
                  },
                },
              },
            },
          },
        };

        // when
        promise = server.inject(postAnswersOptions);
      });

      it('should return 201 HTTP status code', async function () {
        // when
        const response = await promise;

        // then
        expect(response.statusCode).to.equal(201);
      });
    });

    context('when the answer is empty but not in timeout', function () {
      beforeEach(async function () {
        // given
        const learningContent = {
          areas: [{ id: 'recArea1', competenceIds: ['recCompetence'] }],
          competences: [
            {
              id: 'recCompetence',
              areaId: 'recArea1',
              skillIds: ['recSkill1'],
              origin: 'Pix',
            },
          ],
          skills: [
            {
              id: 'recSkill1',
              name: '@recArea1_Competence1_Tube1_Skill1',
              status: 'actif',
              competenceId: 'recCompetence',
            },
          ],
          challenges: [
            {
              id: challengeId,
              competenceId: 'recCompetence',
              skillId: 'recSkill1',
              status: 'validé',
              solution: correctAnswer,
              locales: ['fr-fr'],
              proposals: '${a}',
              type: 'QROC',
            },
          ],
        };
        databaseBuilder.factory.learningContent.build(learningContent);
        await databaseBuilder.commit();

        postAnswersOptions = {
          method: 'POST',
          url: '/api/answers',
          headers: generateAuthenticatedUserRequestHeaders({ userId }),
          payload: {
            data: {
              type: 'answers',
              attributes: {
                value: '',
              },
              relationships: {
                assessment: {
                  data: {
                    type: 'assessments',
                    id: insertedAssessmentId,
                  },
                },
                challenge: {
                  data: {
                    type: 'challenges',
                    id: challengeId,
                  },
                },
              },
            },
          },
        };

        // when
        promise = server.inject(postAnswersOptions);
      });

      it('should return 400 HTTP status code', async function () {
        // when
        const response = await promise;

        // then
        expect(response.statusCode).to.equal(400);
      });
    });
  });
});
