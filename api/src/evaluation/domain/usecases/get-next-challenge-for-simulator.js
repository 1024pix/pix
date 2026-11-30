import { fallbackChallengeLocales } from '../../../shared/domain/services/locale-service.js';
import { STEPS_NAMES } from '../models/SmartRandomStep.js';
import { getSmartRandomLog, logStep } from '../services/smart-random-log-service.js';

/**
 * @param {simulationParameters: SimulationParameters} simulationParameters
 * @param pickChallengeService
 * @param smartRandomService
 * @returns {Promise<{challenge: Challenge | null, smartRandomLog: SmartRandomLog, pixScore: number}}
 */
const getNextChallengeForSimulator = function ({ simulationParameters, pickChallengeService, smartRandomService }) {
  const locales = fallbackChallengeLocales(simulationParameters.locale);
  const { possibleSkillsForNextChallenge, hasAssessmentEnded } = smartRandomService.getPossibleSkillsForNextChallenge({
    knowledgeElements: simulationParameters.knowledgeElements,
    challenges: simulationParameters.challenges,
    locales,
    targetSkills: simulationParameters.skills,
    allAnswers: simulationParameters.answers,
    lastAnswer: simulationParameters.answers.length
      ? simulationParameters.answers[simulationParameters.answers.length - 1]
      : null,
  });

  if (hasAssessmentEnded) {
    return {
      challenge: null,
      smartRandomLog: getSmartRandomLog(),
      pixScore: simulationParameters.pixScore,
    };
  }

  const challenge = pickChallengeService.pickChallenge({
    skills: possibleSkillsForNextChallenge,
    randomSeed: simulationParameters.assessmentId,
    locales,
  });

  logStep(STEPS_NAMES.RANDOM_PICK, [challenge.skill]);

  return { challenge, smartRandomLog: getSmartRandomLog(), pixScore: simulationParameters.pixScore };
};

export { getNextChallengeForSimulator };
