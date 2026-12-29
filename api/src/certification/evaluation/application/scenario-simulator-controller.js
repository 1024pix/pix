import { Readable } from 'node:stream';

import { random } from '../../../shared/infrastructure/utils/random.js';
import { DEFAULT_PROBABILITY_TO_PICK_CHALLENGE } from '../../shared/domain/constants.js';
import { pickAnswerStatusService } from '../../shared/domain/services/pick-answer-status-service.js';
import pickChallengeService from '../domain/services/pick-challenge-service.js';
import { createSeededPassationPickers } from '../domain/services/simulation/seeded-passation-pickers.js';
import { usecases } from '../domain/usecases/index.js';
import { scenarioSimulatorBatchSerializer } from '../infrastructure/serializers/scenario-simulator-batch-serializer.js';

async function simulateFlashAssessmentScenario(
  request,
  h,
  dependencies = {
    scenarioSimulatorBatchSerializer,
    random,
    pickAnswerStatusService,
    pickChallengeService,
    createSeededPassationPickers,
  },
) {
  const {
    initialCapacity,
    numberOfIterations = 1,
    challengePickProbability,
    variationPercent,
    capacity,
    accessibilityAdjustmentNeeded,
    locale,
    stopAtChallenge,
    versionId,
    skillIds,
    challengesConfiguration,
    firstPassationIndex,
  } = request.payload;
  const probabilityToPickChallenge =
    challengePickProbability ??
    challengesConfiguration?.defaultProbabilityToPickChallenge ??
    DEFAULT_PROBABILITY_TO_PICK_CHALLENGE;

  function buildPassationDraws(index) {
    if (firstPassationIndex === undefined) {
      return {
        pickAnswerStatus: dependencies.pickAnswerStatusService.pickAnswerStatusForCapacity(capacity),
        pickChallenge: dependencies.pickChallengeService.getChallengePicker(probabilityToPickChallenge),
      };
    }
    const passationIndex = firstPassationIndex + index;
    const { seed, pickAnswerStatus, pickChallenge } = dependencies.createSeededPassationPickers({
      capacity,
      passationIndex,
      probabilityToPickChallenge,
    });
    return { passationIndex, seed, pickAnswerStatus, pickChallenge };
  }

  async function* generate() {
    for (let index = 0; index < numberOfIterations; index++) {
      const { passationIndex, seed, pickAnswerStatus, pickChallenge } = buildPassationDraws(index);

      const usecaseParams = {
        pickAnswerStatus,
        pickChallenge,
        locale,
        initialCapacity,
        variationPercent,
        accessibilityAdjustmentNeeded,
        stopAtChallenge,
        versionId,
        skillIds,
        challengesConfiguration,
      };
      Object.keys(usecaseParams).forEach((key) => usecaseParams[key] === undefined && delete usecaseParams[key]);

      const simulationReport = await usecases.simulateFlashAssessmentScenario(usecaseParams);

      yield (
        JSON.stringify({
          index,
          passationIndex,
          seed,
          simulationReport: simulationReport.map((answer) => ({
            challengeId: answer.challenge.id,
            skillId: answer.challenge.skill.id,
            competenceId: answer.challenge.skill.competenceId,
            minimumCapability: answer.challenge.minimumCapability,
            difficulty: answer.challenge.difficulty,
            discriminant: answer.challenge.discriminant,
            reward: answer.reward,
            errorRate: answer.errorRate,
            answerStatus: answer.answerStatus,
            capacity: answer.capacity,
            numberOfAvailableChallenges: answer.numberOfAvailableChallenges,
          })),
        }) + '\n'
      );
    }
  }

  const generatedResponse = Readable.from(generate(), { objectMode: false });
  return h.response(generatedResponse).type('text/event-stream; charset=utf-8');
}

/**
 * Bank entry of a calibrated challenge, with what the simulator needs to draw and report.
 * @param {CalibratedChallenge} challenge
 * @returns {object}
 */
function toChallengeBankEntry(challenge) {
  return {
    challengeId: challenge.id,
    difficulty: challenge.difficulty,
    discriminant: challenge.discriminant,
    skillId: challenge.skill?.id ?? null,
    competenceId: challenge.skill?.competenceId ?? null,
    tubeId: challenge.skill?.tubeId ?? null,
    isAccessible: challenge.isAccessible,
  };
}

async function getChallengeBank(request, h) {
  const { versionId } = request.params;
  const { locale } = request.query;
  const challenges = await usecases.getSimulatorChallengeBank({ versionId, locale });
  return h.response({ versionId, locale, challenges: challenges.map(toChallengeBankEntry) });
}

async function validateConfiguration(request, h) {
  const { versionId, challengesConfiguration } = request.payload;
  const validation = await usecases.validateSimulatorConfiguration({ versionId, challengesConfiguration });
  return h.response(validation);
}

async function recalculateCapacities(request, h) {
  const { versionId, initialCapacity, variationPercent, passations } = request.payload;
  const recalculatedPassations = await usecases.recalculateSimulatedCapacities({
    versionId,
    initialCapacity,
    variationPercent,
    passations,
  });
  return h.response({ passations: recalculatedPassations });
}

async function replayEarlyStop(request, h) {
  const { configurations, maximumLength, passations } = request.payload;
  const replayedPassations = await usecases.replaySimulatedEarlyStop({ configurations, maximumLength, passations });
  return h.response({ passations: replayedPassations });
}

export const scenarioSimulatorController = {
  simulateFlashAssessmentScenario,
  getChallengeBank,
  validateConfiguration,
  recalculateCapacities,
  replayEarlyStop,
};
