import { listCandidatePassations } from './required-passations.js';
import { computeClopperPearsonLowerBound, computeClopperPearsonUpperBound } from './statistics.js';

/**
 * Verdicts of one configuration (family 3 sheet, section 7): H3.1 few false stops at θ_seuil + δ,
 * H3.2 many useful stops at θ_seuil − δ, both on one-sided bounds.
 * @param {{ statisticsBelow: object, statisticsAbove: object, thresholds: { falseStopRate: number, usefulStopRate: number } }} params
 *   statisticsBelow at θ_seuil − δ, statisticsAbove at θ_seuil + δ (see `summarizeConfigurationAtCapacity`)
 * @returns {{ 'H3.1': boolean, 'H3.2': boolean }}
 */
export function judgeEarlyStopConfiguration({ statisticsBelow, statisticsAbove, thresholds }) {
  return {
    'H3.1': statisticsAbove.n > 0 && statisticsAbove.stopRateUpperBound <= thresholds.falseStopRate,
    'H3.2': statisticsBelow.n > 0 && statisticsBelow.stopRateLowerBound >= thresholds.usefulStopRate,
  };
}

/**
 * Configuration retained on the tuning series (decided on 2026-12-01): among those passing H3.1 and H3.2, the one
 * sparing the most failures at θ_seuil − δ; on a tie, the one with the fewest false stops at θ_seuil + δ.
 * @param {{ configurationKey: string, verdicts: object, statisticsBelow: object, statisticsAbove: object }[]} judgedConfigurations
 * @returns {string|null} key of the retained configuration, null when none passes
 */
export function chooseEarlyStopConfiguration(judgedConfigurations) {
  const passingConfigurations = judgedConfigurations.filter(({ verdicts }) => verdicts['H3.1'] && verdicts['H3.2']);
  const [retained] = passingConfigurations.toSorted(
    (first, second) =>
      second.statisticsBelow.meanSparedFailures - first.statisticsBelow.meanSparedFailures ||
      first.statisticsAbove.stopRate - second.statisticsAbove.stopRate,
  );
  return retained?.configurationKey ?? null;
}

/**
 * Most false stops at θ_seuil + δ that still pass H3.1 with `numberOfPassations` passations (null if none does).
 * @param {{ numberOfPassations: number, thresholds: { falseStopRate: number, confidence: number } }} params
 * @returns {number|null}
 */
export function computeMaximumFalseStops({ numberOfPassations, thresholds }) {
  const passingCounts = Array.from({ length: numberOfPassations + 1 }, (_, stoppedCount) => stoppedCount).filter(
    (stoppedCount) =>
      computeClopperPearsonUpperBound(stoppedCount, numberOfPassations, thresholds.confidence) <=
      thresholds.falseStopRate,
  );
  return passingCounts.at(-1) ?? null;
}

/**
 * Fewest stops at θ_seuil − δ that pass H3.2 with `numberOfPassations` passations (null if none does).
 * @param {{ numberOfPassations: number, thresholds: { usefulStopRate: number, confidence: number } }} params
 * @returns {number|null}
 */
export function computeMinimumUsefulStops({ numberOfPassations, thresholds }) {
  const passingCounts = Array.from({ length: numberOfPassations + 1 }, (_, stoppedCount) => stoppedCount).filter(
    (stoppedCount) =>
      computeClopperPearsonLowerBound(stoppedCount, numberOfPassations, thresholds.confidence) >=
      thresholds.usefulStopRate,
  );
  return passingCounts[0] ?? null;
}

function passesWithPassations({ stopRateBelow, stopRateAbove, numberOfPassations, thresholds }) {
  const lowerBound = computeClopperPearsonLowerBound(
    Math.round(stopRateBelow * numberOfPassations),
    numberOfPassations,
    thresholds.confidence,
  );
  const upperBound = computeClopperPearsonUpperBound(
    Math.round(stopRateAbove * numberOfPassations),
    numberOfPassations,
    thresholds.confidence,
  );
  return lowerBound >= thresholds.usefulStopRate && upperBound <= thresholds.falseStopRate;
}

/**
 * Passations per capacity needed for H3.1 and H3.2 to pass, assuming the observed stop rates stay the same
 * (estimate, by steps of 100): null beyond 50 000.
 * @param {{ stopRateBelow: number, stopRateAbove: number, fromPassations: number, thresholds: object }} params
 * @returns {number|null}
 */
export function estimateRequiredPassations({ stopRateBelow, stopRateAbove, fromPassations, thresholds }) {
  return (
    listCandidatePassations(fromPassations).find((numberOfPassations) =>
      passesWithPassations({ stopRateBelow, stopRateAbove, numberOfPassations, thresholds }),
    ) ?? null
  );
}

/**
 * Configurations failing H3.1 or H3.2 only for lack of passations: their observed stop rates hold the thresholds, their
 * one-sided bounds do not; sorted by passations needed to conclude, fewest first.
 * @param {{ judgedConfigurations: object[], thresholds: object }} params - see `judgeConfigurations`
 * @returns {{ configurationKey: string, failedHypotheses: string[], requiredPassations: number|null }[]}
 */
export function listUndecidedConfigurations({ judgedConfigurations, thresholds }) {
  return judgedConfigurations
    .filter(
      ({ verdicts, statisticsBelow, statisticsAbove }) =>
        !(verdicts['H3.1'] && verdicts['H3.2']) &&
        statisticsBelow.n > 0 &&
        statisticsAbove.n > 0 &&
        statisticsAbove.stopRate <= thresholds.falseStopRate &&
        statisticsBelow.stopRate >= thresholds.usefulStopRate,
    )
    .map(({ configurationKey, verdicts, statisticsBelow, statisticsAbove }) => ({
      configurationKey,
      failedHypotheses: Object.keys(verdicts).filter((hypothesis) => !verdicts[hypothesis]),
      requiredPassations: estimateRequiredPassations({
        stopRateBelow: statisticsBelow.stopRate,
        stopRateAbove: statisticsAbove.stopRate,
        fromPassations: Math.max(statisticsBelow.n, statisticsAbove.n),
        thresholds,
      }),
    }))
    .toSorted(
      (first, second) =>
        (first.requiredPassations ?? Infinity) - (second.requiredPassations ?? Infinity) ||
        first.configurationKey.localeCompare(second.configurationKey),
    );
}
