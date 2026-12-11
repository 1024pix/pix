import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { expandGrid } from '../simulate-capacity-estimation/configuration.js';
import { findStopStep, summarizeStop, toAnswersForEarlyStop } from './early-stop-replay.js';
import {
  computeClopperPearsonLowerBound,
  computeClopperPearsonUpperBound,
  computeMeanConfidenceInterval,
  mean,
  quantile,
} from './statistics.js';

/**
 * Configurations of R4 explored a posteriori: Cartesian product of the grid of the plan (48 with k, n_min, 1 − α).
 * @param {Record<string, number[]>} earlyStopGrid - `earlyStop.grid` of the plan
 * @returns {{ configurationKey: string, earlyStopConsecutiveFailures: number, earlyStopMinimumLength: number, earlyStopConfidence: number }[]}
 */
export function expandEarlyStopGrid(earlyStopGrid) {
  return expandGrid(earlyStopGrid).map((configuration) => ({
    configurationKey: buildCellKey(configuration),
    ...configuration,
  }));
}

/**
 * Setting of a cell (start, `variationPercent`): family 3 analyses and retains a configuration of R4 for each one.
 * @param {{ initialCapacity?: number, variationPercent?: number }} cell
 * @returns {{ initialCapacity: number|null, variationPercent: number|null }}
 */
export function toSettingOfCell({ initialCapacity = null, variationPercent = null }) {
  return { initialCapacity, variationPercent };
}

/**
 * Stable key of a setting, e.g. `initialCapacity=-3_variationPercent=0.5`.
 * @param {{ initialCapacity: number|null, variationPercent: number|null }} setting
 * @returns {string}
 */
export function toSettingKey(setting) {
  return buildCellKey(toSettingOfCell(setting));
}

/**
 * Early stop features of one passation, kept in memory instead of the passation: for each configuration (same order),
 * the stop step, the failures spared and θ̂ at the stop minus θ̂ at the end (null without stop).
 * @param {{ cell: object, passationIndex: number, answers: object[] }} passationRecord
 * @param {{ configurations: object[], capacityThreshold: number, maximumLength: number }} context
 * @returns {{ cellKey: string, settingKey: string, capacity: number, passationIndex: number, stopSteps: (number|null)[], sparedFailures: number[], informationLosses: (number|null)[] }}
 */
export function toEarlyStopFeatures(
  { cell, passationIndex, answers },
  { configurations, capacityThreshold, maximumLength },
) {
  const answersForEarlyStop = toAnswersForEarlyStop(answers);
  const stops = configurations.map((configuration) =>
    summarizeStop({
      answers,
      stopStep: findStopStep({ answers, answersForEarlyStop, configuration, capacityThreshold, maximumLength }),
    }),
  );
  return {
    cellKey: buildCellKey(cell),
    settingKey: toSettingKey(cell),
    capacity: cell.capacity,
    passationIndex,
    stopSteps: stops.map(({ stopStep }) => stopStep),
    sparedFailures: stops.map(({ sparedFailures }) => sparedFailures),
    informationLosses: stops.map(({ stopped, estimateAtStop, finalEstimate }) =>
      stopped ? estimateAtStop - finalEstimate : null,
    ),
  };
}

/**
 * Statistics of one configuration at one true capacity (family 3 analysis plan, section 4): stop rate and its
 * one-sided bounds (I1 at θ_seuil + δ, I2 at θ_seuil − δ), questions saved and failures spared per passation (I3),
 * θ̂ lost by stopping (I4).
 * @param {object} params
 * @param {object[]} params.features - early stop features of the passations of one true capacity
 * @param {number} params.configurationIndex - position of the configuration in the expanded grid
 * @param {number} params.maximumLength
 * @param {{ confidence: number }} params.thresholds
 * @returns {object}
 */
export function summarizeConfigurationAtCapacity({ features, configurationIndex, maximumLength, thresholds }) {
  const stopSteps = features.map(({ stopSteps: steps }) => steps[configurationIndex]);
  const stoppedCount = stopSteps.filter((stopStep) => stopStep !== null).length;
  const savedQuestions = stopSteps.map((stopStep) => (stopStep === null ? 0 : maximumLength - stopStep));
  const sparedFailures = features.map(({ sparedFailures: spared }) => spared[configurationIndex]);
  const informationLosses = features
    .map(({ informationLosses: losses }) => losses[configurationIndex])
    .filter((loss) => loss !== null);
  return {
    n: features.length,
    stoppedCount,
    stopRate: features.length === 0 ? null : stoppedCount / features.length,
    stopRateUpperBound: computeClopperPearsonUpperBound(stoppedCount, features.length, thresholds.confidence),
    stopRateLowerBound: computeClopperPearsonLowerBound(stoppedCount, features.length, thresholds.confidence),
    meanSavedQuestions: mean(savedQuestions),
    meanSparedFailures: mean(sparedFailures),
    sparedFailuresInterval: computeMeanConfidenceInterval(sparedFailures, thresholds.confidence),
    informationLoss: {
      mean: mean(informationLosses),
      q10: quantile(informationLosses, 0.1),
      median: quantile(informationLosses, 0.5),
      q90: quantile(informationLosses, 0.9),
    },
  };
}
