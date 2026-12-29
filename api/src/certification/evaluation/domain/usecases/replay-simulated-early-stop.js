import { Answer } from '../models/Answer.js';
import { shouldStopEarly } from '../services/algorithm-methods/early-stop.js';

/**
 * @typedef {{ challengeId: string, answerStatus: string, estimatedCapacity: number, errorRate: number }} RecordedAnswer
 * @typedef {{
 *   earlyStopConsecutiveFailures: number,
 *   earlyStopMinimumLength: number,
 *   earlyStopCapacityThreshold: number,
 *   earlyStopConfidence: number,
 * }} EarlyStopConfiguration
 */

/**
 * Early stop (R4) applied afterwards to recorded passations, for each configuration.
 * @param {object} params
 * @param {EarlyStopConfiguration[]} params.configurations
 * @param {number} params.maximumLength - maximumAssessmentLength of the passations
 * @param {{ answers: RecordedAnswer[] }[]} params.passations - recorded answers, in order
 * @returns {{ stopSteps: (number|null)[] }[]} for each passation (same order), the stop step of each configuration
 *   (same order), null without stop
 */
export function replaySimulatedEarlyStop({ configurations, maximumLength, passations }) {
  return passations.map(({ answers }) => {
    const answersForEarlyStop = answers.map(
      ({ challengeId, answerStatus }) => new Answer({ challengeId, result: answerStatus }),
    );
    return {
      stopSteps: configurations.map((configuration) =>
        findStopStep({ answers, answersForEarlyStop, configuration, maximumLength }),
      ),
    };
  });
}

/**
 * First step t < maximumLength where `shouldStopEarly` is true with the first t answers and θ̂, errorRate recorded
 * after the t-th one: what the algorithm computes before choosing the question t + 1.
 * A stop at the last question saves nothing, so it is not checked.
 */
function findStopStep({ answers, answersForEarlyStop, configuration, maximumLength }) {
  const lastCheckedStep = Math.min(answers.length, maximumLength - 1);
  for (let step = 1; step <= lastCheckedStep; step++) {
    const { estimatedCapacity, errorRate } = answers[step - 1];
    const isStopped = shouldStopEarly({
      answers: answersForEarlyStop.slice(0, step),
      capacity: estimatedCapacity,
      errorRate,
      consecutiveFailures: configuration.earlyStopConsecutiveFailures,
      minimumLength: configuration.earlyStopMinimumLength,
      capacityThreshold: configuration.earlyStopCapacityThreshold,
      confidence: configuration.earlyStopConfidence,
    });
    if (isStopped) {
      return step;
    }
  }
  return null;
}
