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
