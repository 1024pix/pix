import { resolveCellSetting } from './features.js';
import {
  computeClopperPearsonInterval,
  computeClopperPearsonLowerBound,
  computeMeanConfidenceInterval,
  mean,
  quantile,
  round,
  standardDeviation,
} from './statistics.js';

export const DECISIVE_HYPOTHESES = Object.freeze(['H1.1', 'H1.2', 'H1.3']);

function roundInterval(interval) {
  return interval === null ? null : interval.map((bound) => round(bound));
}

function isWithin(interval, [low, high]) {
  return interval !== null && interval[0] >= low && interval[1] <= high;
}

function contains(interval, value) {
  return interval !== null && interval[0] <= value && value <= interval[1];
}

function meanByQuestion(passationFeatures, field) {
  const length = Math.max(0, ...passationFeatures.map((features) => features[field].length));
  return Array.from({ length }, (_, questionIndex) =>
    round(
      mean(passationFeatures.map((features) => features[field][questionIndex]).filter((value) => value !== undefined)),
    ),
  );
}

/**
 * H1.5 is judged only when the starting capacity is close enough to the true capacity
 * (|θ − start| < slopeMaxStartDistance, decided on 2026-12-01).
 * @param {{ cell: object, runConfiguration: object, thresholds: object }} params
 * @returns {boolean}
 */
export function isInSlopeZone({ cell, runConfiguration, thresholds }) {
  const initialCapacity = resolveCellSetting({ cell, runConfiguration, name: 'initialCapacity' });
  return initialCapacity !== null && Math.abs(cell.capacity - initialCapacity) < thresholds.slopeMaxStartDistance;
}

// H1.2 passes on the one-sided lower bound: it is undecided only when that bound misses the threshold
// while the upper bound still reaches it, so that a passed cell is never sent to the second round
function isPrecisionUndecided({ precisionLowerBound, precisionInterval }, thresholds) {
  return (
    precisionLowerBound !== null &&
    precisionInterval !== null &&
    precisionLowerBound < thresholds.precisionShare &&
    precisionInterval[1] >= thresholds.precisionShare
  );
}

/**
 * Hypotheses H1.1 to H1.3 that the cell can still pass or fail: the cell is undecided on them
 * (analysis plan, section 5), and is completed in the second round.
 * @param {object} intervals
 * @param {number[]|null} intervals.biasInterval
 * @param {number|null} intervals.precisionLowerBound - one-sided lower bound, used by the H1.2 verdict
 * @param {number[]|null} intervals.precisionInterval - two-sided interval, for its upper bound
 * @param {number[]|null} intervals.coverageInterval
 * @param {object} thresholds
 * @returns {string[]}
 */
export function findUndecidedHypotheses(
  { biasInterval, precisionLowerBound, precisionInterval, coverageInterval },
  thresholds,
) {
  return [
    contains(biasInterval, -thresholds.bias) || contains(biasInterval, thresholds.bias) ? 'H1.1' : null,
    isPrecisionUndecided({ precisionLowerBound, precisionInterval }, thresholds) ? 'H1.2' : null,
    contains(coverageInterval, thresholds.coverage[0]) || contains(coverageInterval, thresholds.coverage[1])
      ? 'H1.3'
      : null,
  ].filter((hypothesis) => hypothesis !== null);
}

/**
 * Statistics of one cell (analysis plan, section 3): indicators, intervals, verdicts and undecided hypotheses.
 * @param {object[]} passationFeatures - features of the passations of one cell (see `toPassationFeatures`)
 * @param {{ runConfiguration: object, thresholds: object }} context
 * @returns {object}
 */
export function summarizeCell(passationFeatures, { runConfiguration, thresholds }) {
  const { cell, cellKey } = passationFeatures[0];
  const completedPassations = passationFeatures.filter((features) => features.error !== null);
  const numberOfCompletedPassations = completedPassations.length;
  const errors = completedPassations.map((features) => features.error);
  const slopes = passationFeatures.map((features) => features.slope).filter((slope) => slope !== null);
  const preciseCount = errors.filter((error) => Math.abs(error) < thresholds.precisionError).length;
  const coveredCount = completedPassations.filter(
    (features) => Math.abs(features.error) <= thresholds.coverageMultiplier * features.finalErrorRate,
  ).length;

  const biasInterval = computeMeanConfidenceInterval(errors, thresholds.confidence);
  const precisionLowerBound =
    numberOfCompletedPassations === 0
      ? null
      : computeClopperPearsonLowerBound(preciseCount, numberOfCompletedPassations, thresholds.confidence);
  const precisionInterval =
    numberOfCompletedPassations === 0
      ? null
      : computeClopperPearsonInterval(preciseCount, numberOfCompletedPassations, thresholds.confidence);
  const coverageInterval =
    numberOfCompletedPassations === 0
      ? null
      : computeClopperPearsonInterval(coveredCount, numberOfCompletedPassations, thresholds.confidence);
  const slopeInterval = computeMeanConfidenceInterval(slopes, thresholds.confidence);
  const inSlopeZone = isInSlopeZone({ cell, runConfiguration, thresholds });
  const sdError = standardDeviation(errors);
  const meanError = mean(errors);

  const verdicts = {
    'H1.1': isWithin(biasInterval, [-thresholds.bias, thresholds.bias]),
    'H1.2': precisionLowerBound !== null && precisionLowerBound >= thresholds.precisionShare,
    'H1.3': isWithin(coverageInterval, thresholds.coverage),
    'H1.5': inSlopeZone && slopeInterval !== null ? slopeInterval[1] < thresholds.slope : null,
  };

  return {
    cellKey,
    cell: { ...cell },
    n: numberOfCompletedPassations,
    bias: round(meanError),
    biasInterval: roundInterval(biasInterval),
    precisionShare: numberOfCompletedPassations === 0 ? null : round(preciseCount / numberOfCompletedPassations),
    precisionLowerBound: round(precisionLowerBound),
    precisionInterval: roundInterval(precisionInterval),
    coverage: numberOfCompletedPassations === 0 ? null : round(coveredCount / numberOfCompletedPassations),
    coverageInterval: roundInterval(coverageInterval),
    slope: round(mean(slopes)),
    slopeInterval: roundInterval(slopeInterval),
    inSlopeZone,
    verdicts,
    passed: DECISIVE_HYPOTHESES.every((hypothesis) => verdicts[hypothesis]),
    failedHypotheses: DECISIVE_HYPOTHESES.filter((hypothesis) => !verdicts[hypothesis]),
    undecidedHypotheses: findUndecidedHypotheses(
      { biasInterval, precisionLowerBound, precisionInterval, coverageInterval },
      thresholds,
    ),
    sdEstimate: round(sdError),
    meanSquaredError: meanError === null || sdError === null ? null : round(meanError ** 2 + sdError ** 2),
    errorRateRatio:
      sdError === null || sdError === 0
        ? null
        : round(mean(completedPassations.map((features) => features.finalErrorRate)) / sdError),
    errorQuantiles: {
      q05: round(quantile(errors, 0.05)),
      median: round(quantile(errors, 0.5)),
      q95: round(quantile(errors, 0.95)),
    },
    meanDeltaByQuestion: meanByQuestion(passationFeatures, 'deltas'),
    meanAbsoluteErrorByQuestion: meanByQuestion(passationFeatures, 'absoluteErrors'),
  };
}

/**
 * Statistics of every cell, in plan order of first appearance.
 * @param {object[]} passationFeatures - features of every passation read
 * @param {{ runConfiguration: object, thresholds: object }} context
 * @returns {object[]}
 */
export function summarizeCells(passationFeatures, context) {
  return [...Map.groupBy(passationFeatures, (features) => features.cellKey).values()].map((cellFeatures) =>
    summarizeCell(cellFeatures, context),
  );
}
