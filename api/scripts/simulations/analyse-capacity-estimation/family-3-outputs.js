import { buildAnalysisKeys } from './analysis-run.js';
import { chooseEarlyStopConfiguration, judgeEarlyStopConfiguration } from './early-stop-decisions.js';
import { summarizeConfigurationAtCapacity } from './early-stop-statistics.js';
import { renderFamily3ResultsHtml } from './family-3-results-html.js';
import { round } from './statistics.js';
import { RULES_VERSION } from './thresholds.js';

const TUNING_STAGE = 'reglage';
// θ_seuil recomputed by the analysis on the same bank as the run: any gap beyond this is an anomaly
const THRESHOLD_TOLERANCE = 1e-9;

function roundInterval(interval) {
  return interval === null ? null : interval.map((bound) => round(bound));
}

/**
 * Statistics of a configuration at one capacity, rounded for the output files (decisions use the exact values).
 * @param {object} statistics - see `summarizeConfigurationAtCapacity`
 * @returns {object}
 */
export function roundConfigurationStatistics(statistics) {
  return {
    ...statistics,
    stopRate: round(statistics.stopRate),
    stopRateUpperBound: round(statistics.stopRateUpperBound),
    stopRateLowerBound: round(statistics.stopRateLowerBound),
    meanSavedQuestions: round(statistics.meanSavedQuestions),
    meanSparedFailures: round(statistics.meanSparedFailures),
    sparedFailuresInterval: roundInterval(statistics.sparedFailuresInterval),
    informationLoss: Object.fromEntries(
      Object.entries(statistics.informationLoss).map(([name, value]) => [name, round(value)]),
    ),
  };
}

/**
 * Stop rate along θ for one configuration (stop curve): grid of family 2 and capacities around θ_seuil together.
 * @param {{ featuresByCapacity: Map<number, object[]>, configurationIndex: number }} params
 * @returns {{ capacity: number, n: number, stopRate: number|null }[]} sorted by capacity
 */
export function buildStopCurve({ featuresByCapacity, configurationIndex }) {
  return [...featuresByCapacity.entries()]
    .toSorted(([first], [second]) => first - second)
    .map(([capacity, features]) => {
      const stoppedCount = features.filter(({ stopSteps }) => stopSteps[configurationIndex] !== null).length;
      return { capacity, n: features.length, stopRate: features.length === 0 ? null : stoppedCount / features.length };
    });
}

/**
 * A stop curve should not rise with θ: a rise signals a problem (bank, imposed positions) to look at.
 * @param {{ stopRate: number|null }[]} stopCurve
 * @returns {boolean}
 */
export function isStopCurveDecreasing(stopCurve) {
  const stopRates = stopCurve.map(({ stopRate }) => stopRate).filter((stopRate) => stopRate !== null);
  return stopRates.every((stopRate, index) => index === 0 || stopRate <= stopRates[index - 1]);
}

/**
 * θ_seuil check (family 3 analysis plan, section 3): the analysis recomputes it on the bank of the run and finds the
 * value recorded when the run started.
 * @param {{ recorded: object, recomputed: object }} params - `capacityFromEarlyStopThreshold` of the manifest,
 *   result of `computeEarlyStopThreshold` on `banque.json`
 * @returns {object}
 */
export function checkEarlyStopThreshold({ recorded, recomputed }) {
  return {
    recordedThetaThreshold: recorded.thetaThreshold,
    recomputedThetaThreshold: recomputed.thetaThreshold,
    consistent: Math.abs(recorded.thetaThreshold - recomputed.thetaThreshold) <= THRESHOLD_TOLERANCE,
    numberOfEasiestChallenges: recomputed.numberOfEasiestChallenges,
    highestEasiestDifficulty: recomputed.highestEasiestDifficulty,
  };
}

/**
 * Validation series made of new passations (H3.3): its passation numbers never meet those of the tuning series.
 * @param {{ tuningRanges: { from: number, to: number }[], validationRanges: { from: number, to: number }[] }} params
 * @returns {{ disjoint: boolean, tuningRanges: object[], validationRanges: object[] }}
 */
export function checkDisjointSeries({ tuningRanges, validationRanges }) {
  const overlaps = validationRanges.some((validation) =>
    tuningRanges.some((tuning) => validation.from < tuning.to && tuning.from < validation.to),
  );
  return { disjoint: !overlaps, tuningRanges, validationRanges };
}

/**
 * Every configuration judged at the capacities of the criteria, with its stop curve (exact values).
 * @param {object} params
 * @param {object[]} params.configurations - see `expandEarlyStopGrid`
 * @param {Map<number, object[]>} params.seriesFeaturesByCapacity - tuning or validation series, by capacity
 * @param {Map<number, object[]>} params.curveFeaturesByCapacity - every passation read, by capacity
 * @param {number[]} params.capacities - θ_seuil − δ, θ_seuil, θ_seuil + δ
 * @param {number} params.maximumLength
 * @param {object} params.thresholds - EARLY_STOP_THRESHOLDS
 * @returns {object[]}
 */
export function judgeConfigurations({
  configurations,
  seriesFeaturesByCapacity,
  curveFeaturesByCapacity,
  capacities,
  maximumLength,
  thresholds,
}) {
  const [belowCapacity, thresholdCapacity, aboveCapacity] = capacities;
  return configurations.map((configuration, configurationIndex) => {
    const summarizeAt = (capacity) =>
      summarizeConfigurationAtCapacity({
        features: seriesFeaturesByCapacity.get(capacity) ?? [],
        configurationIndex,
        maximumLength,
        thresholds,
      });
    const statisticsBelow = summarizeAt(belowCapacity);
    const statisticsAbove = summarizeAt(aboveCapacity);
    const stopCurve = buildStopCurve({ featuresByCapacity: curveFeaturesByCapacity, configurationIndex });
    return {
      ...configuration,
      statisticsBelow,
      statisticsAtThreshold: summarizeAt(thresholdCapacity),
      statisticsAbove,
      verdicts: judgeEarlyStopConfiguration({ statisticsBelow, statisticsAbove, thresholds }),
      stopCurve,
      decreasingStopCurve: isStopCurveDecreasing(stopCurve),
    };
  });
}

function roundJudgedConfiguration(judgedConfiguration) {
  return {
    ...judgedConfiguration,
    statisticsBelow: roundConfigurationStatistics(judgedConfiguration.statisticsBelow),
    statisticsAtThreshold: roundConfigurationStatistics(judgedConfiguration.statisticsAtThreshold),
    statisticsAbove: roundConfigurationStatistics(judgedConfiguration.statisticsAbove),
    stopCurve: judgedConfiguration.stopCurve.map((point) => ({ ...point, stopRate: round(point.stopRate) })),
  };
}

/**
 * Files deposited by a family 3 analysis, and the summary of its manifest:
 * - `controles-prealables.json`: passations read, θ_seuil recomputed, disjoint series (validation);
 * - `resultats.json` and `rapport.html`: every configuration judged and the retained one (tuning), or the retained
 *   configuration checked on new passations (validation, H3.3).
 * @param {object} params
 * @param {string} params.stage - `reglage` or `validation`
 * @param {object} params.manifest - manifest of the analysis run
 * @param {{ planName: string, planHash: string, versionId: number }} params.runs
 * @param {object} params.earlyStopThreshold - `capacityFromEarlyStopThreshold` of the series
 * @param {object|null} [params.configuration] - fixed settings and grid of the simulation, see `buildSimulationConfiguration`
 * @param {object} params.preliminaryChecks
 * @param {object[]} params.judgedConfigurations - see `judgeConfigurations`
 * @param {object} params.thresholds
 * @param {string} params.generatedAt
 * @returns {{ files: { key: string, value: object }[], pages: { key: string, html: string }[], summary: object }}
 */
export function buildFamily3StageOutputs({
  stage,
  manifest,
  runs,
  earlyStopThreshold,
  configuration = null,
  preliminaryChecks,
  judgedConfigurations,
  thresholds,
  generatedAt,
}) {
  const analysisKeys = buildAnalysisKeys(manifest.analysisId);
  const retainedConfigurationKey =
    stage === TUNING_STAGE
      ? chooseEarlyStopConfiguration(judgedConfigurations)
      : (judgedConfigurations[0]?.configurationKey ?? null);
  const validationPassed =
    stage === TUNING_STAGE
      ? null
      : judgedConfigurations.length === 1 && Object.values(judgedConfigurations[0].verdicts).every(Boolean);
  const results = {
    analysisId: manifest.analysisId,
    rulesVersion: RULES_VERSION,
    family: 'famille-3',
    stage,
    simulationIds: [...manifest.links.simulationIds],
    referenceAnalysisId: manifest.links.referenceAnalysisId,
    tuningAnalysisId: manifest.links.tuningAnalysisId ?? null,
    planName: runs.planName,
    planHash: runs.planHash,
    versionId: runs.versionId,
    thresholds,
    configuration,
    earlyStopThreshold,
    retainedConfigurationKey,
    validationPassed,
    configurations: judgedConfigurations.map(roundJudgedConfiguration),
  };
  return {
    files: [
      { key: analysisKeys.preliminaryChecks, value: preliminaryChecks },
      { key: analysisKeys.results, value: results },
    ],
    pages: [
      { key: analysisKeys.resultsPage, html: renderFamily3ResultsHtml({ results, preliminaryChecks, generatedAt }) },
    ],
    summary: {
      stage,
      thetaThreshold: earlyStopThreshold.thetaThreshold,
      numberOfConfigurations: judgedConfigurations.length,
      passingConfigurations: judgedConfigurations.filter(({ verdicts }) => Object.values(verdicts).every(Boolean))
        .length,
      retainedConfigurationKey,
      validationPassed,
    },
  };
}
