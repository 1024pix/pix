import { Answer } from '../../../src/certification/evaluation/domain/models/Answer.js';
import { shouldStopEarly } from '../../../src/certification/evaluation/domain/services/algorithm-methods/early-stop.js';

const FAILED_STATUS = 'ko';

/**
 * Recorded answers turned into the answers of the API (`isOk()`), as `shouldStopEarly` reads them.
 * @param {{ answerStatus: string, challengeId: string }[]} answers - recorded answers
 * @returns {Answer[]}
 */
export function toAnswersForEarlyStop(answers) {
  return answers.map(({ answerStatus, challengeId }) => new Answer({ result: answerStatus, challengeId }));
}

/**
 * Step where R4 stops the passation, applied afterwards (family 3 analysis plan, section 2): first t < maximumLength
 * where `shouldStopEarly` of the API is true with the first t answers and θ̂, errorRate recorded after the t-th one —
 * exactly what the algorithm computes before choosing the question t + 1. A stop at the last question saves nothing.
 * @param {object} params
 * @param {{ estimatedCapacity: number, errorRate: number }[]} params.answers - recorded answers, in order
 * @param {Answer[]} params.answersForEarlyStop - the same answers, see `toAnswersForEarlyStop`
 * @param {{ earlyStopConsecutiveFailures: number, earlyStopMinimumLength: number, earlyStopConfidence: number }} params.configuration
 * @param {number} params.capacityThreshold - θ_seuil
 * @param {number} params.maximumLength - maximumAssessmentLength
 * @returns {number|null} number of answers when the passation stops, null without stop
 */
export function findStopStep({ answers, answersForEarlyStop, configuration, capacityThreshold, maximumLength }) {
  const lastCheckedStep = Math.min(answers.length, maximumLength - 1);
  for (let step = 1; step <= lastCheckedStep; step++) {
    const { estimatedCapacity, errorRate } = answers[step - 1];
    const isStopped = shouldStopEarly({
      answers: answersForEarlyStop.slice(0, step),
      capacity: estimatedCapacity,
      errorRate,
      consecutiveFailures: configuration.earlyStopConsecutiveFailures,
      minimumLength: configuration.earlyStopMinimumLength,
      capacityThreshold,
      confidence: configuration.earlyStopConfidence,
    });
    if (isStopped) {
      return step;
    }
  }
  return null;
}

/**
 * What a stop changes for one passation (I3, I4): questions saved, failures spared, θ̂ at the stop and at the end.
 * @param {{ answers: { answerStatus: string, estimatedCapacity: number }[], stopStep: number|null }} params
 * @returns {{ stopped: boolean, stopStep: number|null, savedQuestions: number, sparedFailures: number, estimateAtStop: number|null, finalEstimate: number|null }}
 */
export function summarizeStop({ answers, stopStep }) {
  const finalEstimate = answers.at(-1)?.estimatedCapacity ?? null;
  if (stopStep === null) {
    return { stopped: false, stopStep, savedQuestions: 0, sparedFailures: 0, estimateAtStop: null, finalEstimate };
  }
  const answersAfterStop = answers.slice(stopStep);
  return {
    stopped: true,
    stopStep,
    savedQuestions: answersAfterStop.length,
    sparedFailures: answersAfterStop.filter(({ answerStatus }) => answerStatus === FAILED_STATUS).length,
    estimateAtStop: answers[stopStep - 1].estimatedCapacity,
    finalEstimate,
  };
}
