/**
 * Statistics of a configuration of R4 at one capacity, as `summarizeConfigurationAtCapacity` gives them.
 * @param {{ stopRate?: number, meanSparedFailures?: number }} [params]
 * @returns {object}
 */
export function buildConfigurationStatistics({ stopRate = 0, meanSparedFailures = 0 } = {}) {
  return {
    n: 2000,
    stoppedCount: Math.round(stopRate * 2000),
    stopRate,
    stopRateUpperBound: stopRate + 0.005,
    stopRateLowerBound: Math.max(0, stopRate - 0.015),
    meanSavedQuestions: 8,
    meanSparedFailures,
    sparedFailuresInterval: [meanSparedFailures - 0.1, meanSparedFailures + 0.1],
    informationLoss: { mean: -0.3, q10: -0.6, median: -0.3, q90: 0 },
  };
}

/**
 * A configuration of R4 judged at the capacities of the criteria, with its stop curve.
 * @param {{ k: number, passes?: boolean, meanSparedFailures?: number, falseStopRate?: number, usefulStopRate?: number }} params
 * @returns {object}
 */
export function buildJudgedConfiguration({
  k,
  passes = true,
  meanSparedFailures = 4,
  falseStopRate = 0.002,
  usefulStopRate = 0.9,
}) {
  return {
    configurationKey: `earlyStopConfidence=0.95_earlyStopConsecutiveFailures=${k}_earlyStopMinimumLength=6`,
    earlyStopConsecutiveFailures: k,
    earlyStopMinimumLength: 6,
    earlyStopConfidence: 0.95,
    statisticsBelow: buildConfigurationStatistics({ stopRate: usefulStopRate, meanSparedFailures }),
    statisticsAtThreshold: buildConfigurationStatistics({ stopRate: 0.4 }),
    statisticsAbove: buildConfigurationStatistics({ stopRate: falseStopRate }),
    verdicts: { 'H3.1': passes, 'H3.2': passes },
    stopCurve: [
      { capacity: -4, n: 200, stopRate: 0.95 },
      { capacity: -3.46, n: 2000, stopRate: usefulStopRate },
      { capacity: 0, n: 200, stopRate: 0 },
    ],
    decreasingStopCurve: true,
  };
}

export const EARLY_STOP_THRESHOLD = Object.freeze({
  thetaThreshold: -2.4567,
  easiestShare: 0.1,
  successRate: 0.15,
  numberOfEasiestChallenges: 40,
  highestEasiestDifficulty: -3.1,
  indifferenceZone: 1,
  capacities: [-3.46, -2.46, -1.46],
});
