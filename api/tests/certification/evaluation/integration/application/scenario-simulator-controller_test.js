import { expect } from 'chai';
import sinon from 'sinon';

import { scenarioSimulatorRoute as moduleUnderTest } from '../../../../../src/certification/evaluation/application/scenario-simulator-route.js';
import pickChallengeService from '../../../../../src/certification/evaluation/domain/services/pick-challenge-service.js';
import { buildPassationSeed } from '../../../../../src/certification/evaluation/domain/services/simulation/seeded-random.js';
import { usecases } from '../../../../../src/certification/evaluation/domain/usecases/index.js';
import { pickAnswerStatusService } from '../../../../../src/certification/shared/domain/services/pick-answer-status-service.js';
import { securityPreHandlers } from '../../../../../src/shared/application/security-pre-handlers.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { HttpTestServer } from '../../../../tooling/server/http-test-server.js';
import { parseNDJSON } from '../../../../tooling/test-utils/json.js';

describe('Integration | Application | scenario-simulator-controller', function () {
  let httpTestServer;
  let simulationResults;
  let reward1;
  let errorRate1;
  let challenge1;
  let capacity1;
  const initialCapacity = 2;

  beforeEach(async function () {
    sinon.stub(usecases, 'simulateFlashAssessmentScenario');
    sinon.stub(securityPreHandlers, 'checkAdminMemberHasRoleSuperAdmin');
    sinon.stub(pickAnswerStatusService, 'pickAnswerStatusFromArray');
    sinon.stub(pickAnswerStatusService, 'pickAnswerStatusForCapacity');
    sinon.stub(pickChallengeService, 'getChallengePicker');

    httpTestServer = new HttpTestServer();
    await httpTestServer.register(moduleUnderTest);
  });

  describe('/api/scenario-simulator', function () {
    describe('#post', function () {
      beforeEach(async function () {
        challenge1 = domainBuilder.buildChallenge({ id: 'chall1', successProbabilityThreshold: 0.65 });
        reward1 = 0.2;
        errorRate1 = 0.3;
        capacity1 = 0.4;
        simulationResults = [
          {
            challenge: challenge1,
            reward: reward1,
            errorRate: errorRate1,
            capacity: capacity1,
            answerStatus: 'ok',
            numberOfAvailableChallenges: 1,
          },
        ];
      });

      context('When configuring the challenge pick probability', function () {
        it('should call simulateFlashAssessmentScenario usecase with correct arguments', async function () {
          // given
          const challengePickProbability = 40;
          const versionId = 1;

          const pickChallengeImplementation = sinon.stub();
          pickChallengeService.getChallengePicker
            .withArgs(challengePickProbability)
            .returns(pickChallengeImplementation);
          const pickAnswerStatusForCapacityImplementation = sinon.stub();
          pickAnswerStatusService.pickAnswerStatusForCapacity
            .withArgs(6)
            .returns(pickAnswerStatusForCapacityImplementation);

          usecases.simulateFlashAssessmentScenario
            .withArgs({
              pickAnswerStatus: pickAnswerStatusForCapacityImplementation,
              locale: 'en',
              pickChallenge: pickChallengeImplementation,
              initialCapacity,
              versionId,
            })
            .resolves(simulationResults);
          securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

          // when
          const response = await httpTestServer.request(
            'POST',
            '/api/scenario-simulator',
            {
              initialCapacity,
              capacity: 6,
              challengePickProbability,
              locale: 'en',
              versionId,
            },
            null,
          );

          // then
          expect(response.statusCode).to.equal(200);
          const parsedResult = parseNDJSON(response.result);
          expect(parsedResult).to.deep.equal([
            {
              index: 0,
              simulationReport: [
                {
                  challengeId: challenge1.id,
                  skillId: challenge1.skill.id,
                  competenceId: challenge1.skill.competenceId,
                  errorRate: errorRate1,
                  capacity: capacity1,
                  minimumCapability: 0.6190392084062237,
                  answerStatus: 'ok',
                  reward: reward1,
                  difficulty: challenge1.difficulty,
                  discriminant: challenge1.discriminant,
                  numberOfAvailableChallenges: 1,
                },
              ],
            },
          ]);
        });
      });

      context('When the route is called with correct arguments', function () {
        context('When the route is called without an initial capacity', function () {
          it('should call simulateFlashAssessmentScenario usecase with correct arguments', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.returns(pickChallengeImplementation);
            const pickAnswerStatusFromCapacityImplementation = sinon.stub();
            pickAnswerStatusService.pickAnswerStatusForCapacity
              .withArgs(capacity)
              .returns(pickAnswerStatusFromCapacityImplementation);

            usecases.simulateFlashAssessmentScenario
              .withArgs({
                pickChallenge: pickChallengeImplementation,
                locale: 'en',
                pickAnswerStatus: pickAnswerStatusFromCapacityImplementation,
                versionId,
              })
              .resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              {
                capacity,
                locale: 'en',
                versionId,
              },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
            const parsedResult = parseNDJSON(response.result);
            expect(parsedResult).to.deep.equal([
              {
                index: 0,
                simulationReport: [
                  {
                    challengeId: challenge1.id,
                    skillId: challenge1.skill.id,
                    competenceId: challenge1.skill.competenceId,
                    errorRate: errorRate1,
                    capacity: capacity1,
                    minimumCapability: 0.6190392084062237,
                    answerStatus: 'ok',
                    reward: reward1,
                    difficulty: challenge1.difficulty,
                    discriminant: challenge1.discriminant,
                    numberOfAvailableChallenges: 1,
                  },
                ],
              },
            ]);
          });
        });

        context('When the route is called with an initial capacity', function () {
          it('should call simulateFlashAssessmentScenario usecase with correct arguments', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.returns(pickChallengeImplementation);
            const pickAnswerStatusFromCapacityImplementation = sinon.stub();
            pickAnswerStatusService.pickAnswerStatusForCapacity
              .withArgs(capacity)
              .returns(pickAnswerStatusFromCapacityImplementation);

            usecases.simulateFlashAssessmentScenario
              .withArgs({
                pickChallenge: pickChallengeImplementation,
                locale: 'en',
                pickAnswerStatus: pickAnswerStatusFromCapacityImplementation,
                initialCapacity,
                versionId,
              })
              .resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              {
                capacity,
                initialCapacity,
                locale: 'en',
                versionId,
              },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
            const parsedResult = parseNDJSON(response.result);
            expect(parsedResult).to.deep.equal([
              {
                index: 0,
                simulationReport: [
                  {
                    challengeId: challenge1.id,
                    skillId: challenge1.skill.id,
                    competenceId: challenge1.skill.competenceId,
                    errorRate: errorRate1,
                    capacity: capacity1,
                    minimumCapability: 0.6190392084062237,
                    answerStatus: 'ok',
                    reward: reward1,
                    difficulty: challenge1.difficulty,
                    discriminant: challenge1.discriminant,
                    numberOfAvailableChallenges: 1,
                  },
                ],
              },
            ]);
          });
        });

        context('When the route is called with uppercased supported locale', function () {
          it('should call simulateFlashAssessmentScenario usecase with correct arguments', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.returns(pickChallengeImplementation);
            const pickAnswerStatusFromCapacityImplementation = sinon.stub();
            pickAnswerStatusService.pickAnswerStatusForCapacity
              .withArgs(capacity)
              .returns(pickAnswerStatusFromCapacityImplementation);

            usecases.simulateFlashAssessmentScenario
              .withArgs({
                pickChallenge: pickChallengeImplementation,
                locale: 'en',
                pickAnswerStatus: pickAnswerStatusFromCapacityImplementation,
                initialCapacity,
                versionId,
              })
              .resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              {
                capacity,
                initialCapacity,
                locale: 'EN',
                versionId,
              },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
            const parsedResult = parseNDJSON(response.result);
            expect(parsedResult).to.deep.equal([
              {
                index: 0,
                simulationReport: [
                  {
                    challengeId: challenge1.id,
                    skillId: challenge1.skill.id,
                    competenceId: challenge1.skill.competenceId,
                    errorRate: errorRate1,
                    capacity: capacity1,
                    minimumCapability: 0.6190392084062237,
                    answerStatus: 'ok',
                    reward: reward1,
                    difficulty: challenge1.difficulty,
                    discriminant: challenge1.discriminant,
                    numberOfAvailableChallenges: 1,
                  },
                ],
              },
            ]);
          });
        });

        context('When the route is called with non supported locale', function () {
          it('should returns 400', async function () {
            // given
            const capacity = -3.1;

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              {
                capacity,
                initialCapacity,
                locale: 'jp',
              },
              null,
            );

            // then
            expect(response.statusCode).to.equal(400);
            expect(response.result.errors[0].detail).to.have.string('"locale" must be one of');
          });
        });

        context('When the route is called with a skill list', function () {
          it('should call simulateFlashAssessmentScenario usecase with skillIds', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;
            const skillIds = ['recSkill1', 'recSkill2'];

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.returns(pickChallengeImplementation);
            const pickAnswerStatusFromCapacityImplementation = sinon.stub();
            pickAnswerStatusService.pickAnswerStatusForCapacity
              .withArgs(capacity)
              .returns(pickAnswerStatusFromCapacityImplementation);

            usecases.simulateFlashAssessmentScenario
              .withArgs({
                locale: 'en',
                pickChallenge: pickChallengeImplementation,
                pickAnswerStatus: pickAnswerStatusFromCapacityImplementation,
                versionId,
                skillIds,
              })
              .resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              {
                capacity,
                locale: 'en',
                versionId,
                skillIds,
              },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
          });
        });

        context('When the route is called with an algorithm configuration', function () {
          it('should give the configuration to the usecase and pick challenges with its probability', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;
            const challengesConfiguration = {
              maximumAssessmentLength: 20,
              defaultProbabilityToPickChallenge: 33,
              earlyStopConsecutiveFailures: 3,
              earlyStopMinimumLength: 4,
              earlyStopCapacityThreshold: -3.833,
              earlyStopConfidence: 0.9,
            };

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.withArgs(33).returns(pickChallengeImplementation);
            const pickAnswerStatusFromCapacityImplementation = sinon.stub();
            pickAnswerStatusService.pickAnswerStatusForCapacity
              .withArgs(capacity)
              .returns(pickAnswerStatusFromCapacityImplementation);

            usecases.simulateFlashAssessmentScenario
              .withArgs({
                locale: 'en',
                pickChallenge: pickChallengeImplementation,
                pickAnswerStatus: pickAnswerStatusFromCapacityImplementation,
                versionId,
                challengesConfiguration,
              })
              .resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              { capacity, locale: 'en', versionId, challengesConfiguration },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
          });

          it('should pick challenges with challengePickProbability over the configuration probability', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;
            const challengesConfiguration = { defaultProbabilityToPickChallenge: 33 };

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.withArgs(20).returns(pickChallengeImplementation);
            pickAnswerStatusService.pickAnswerStatusForCapacity.returns(sinon.stub());
            usecases.simulateFlashAssessmentScenario.resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              { capacity, locale: 'en', versionId, challengePickProbability: 20, challengesConfiguration },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
            expect(usecases.simulateFlashAssessmentScenario).to.have.been.calledWithMatch({
              pickChallenge: pickChallengeImplementation,
            });
          });

          it('should return a 400 error when the configuration has an unknown setting', async function () {
            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              { capacity: -3.1, locale: 'en', versionId: 1, challengesConfiguration: { unknownSetting: 1 } },
              null,
            );

            // then
            expect(response.statusCode).to.equal(400);
            expect(response.result.errors[0].detail).to.have.string(
              '"challengesConfiguration.unknownSetting" is not allowed',
            );
          });
        });

        context('When the route is called with a first passation index', function () {
          it('should simulate seeded passations and give their index and seed', async function () {
            // given
            const capacity = 1.5;
            usecases.simulateFlashAssessmentScenario.resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              { capacity, locale: 'en', versionId: 1, numberOfIterations: 2, firstPassationIndex: 7 },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
            const parsedResult = parseNDJSON(response.result);
            expect(
              parsedResult.map(({ index, passationIndex, seed }) => ({ index, passationIndex, seed })),
            ).to.deep.equal([
              { index: 0, passationIndex: 7, seed: buildPassationSeed({ capacity, passationIndex: 7 }) },
              { index: 1, passationIndex: 8, seed: buildPassationSeed({ capacity, passationIndex: 8 }) },
            ]);
            expect(pickAnswerStatusService.pickAnswerStatusForCapacity).not.to.have.been.called;
            expect(pickChallengeService.getChallengePicker).not.to.have.been.called;
            expect(usecases.simulateFlashAssessmentScenario).to.have.been.calledTwice;
          });

          it('should return a 400 error when the first passation index is negative', async function () {
            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              { capacity: 1.5, locale: 'en', versionId: 1, firstPassationIndex: -1 },
              null,
            );

            // then
            expect(response.statusCode).to.equal(400);
          });
        });

        context('When the route is called with a version ID', function () {
          it('should call simulateFlashAssessmentScenario usecase with correct arguments', async function () {
            // given
            const capacity = -3.1;
            const versionId = 1;

            const pickChallengeImplementation = sinon.stub();
            pickChallengeService.getChallengePicker.returns(pickChallengeImplementation);
            const pickAnswerStatusFromCapacityImplementation = sinon.stub();
            pickAnswerStatusService.pickAnswerStatusForCapacity
              .withArgs(capacity)
              .returns(pickAnswerStatusFromCapacityImplementation);

            usecases.simulateFlashAssessmentScenario
              .withArgs({
                locale: 'en',
                initialCapacity,
                pickChallenge: pickChallengeImplementation,
                pickAnswerStatus: pickAnswerStatusFromCapacityImplementation,
                versionId,
              })
              .resolves(simulationResults);
            securityPreHandlers.checkAdminMemberHasRoleSuperAdmin.returns(() => true);

            // when
            const response = await httpTestServer.request(
              'POST',
              '/api/scenario-simulator',
              {
                capacity,
                initialCapacity,
                locale: 'en',
                versionId,
              },
              null,
            );

            // then
            expect(response.statusCode).to.equal(200);
            const parsedResult = parseNDJSON(response.result);
            expect(parsedResult).to.deep.equal([
              {
                index: 0,
                simulationReport: [
                  {
                    challengeId: challenge1.id,
                    skillId: challenge1.skill.id,
                    competenceId: challenge1.skill.competenceId,
                    errorRate: errorRate1,
                    capacity: capacity1,
                    minimumCapability: 0.6190392084062237,
                    answerStatus: 'ok',
                    reward: reward1,
                    difficulty: challenge1.difficulty,
                    discriminant: challenge1.discriminant,
                    numberOfAvailableChallenges: 1,
                  },
                ],
              },
            ]);
          });
        });
      });
    });
  });
});
