import { resolveCellSetting } from './features.js';
import { isWithin, overlaps, straddles } from './intervals.js';
import {
  combineRequiredPassations,
  estimatePassationsForMean,
  estimatePassationsForProportion,
  isDecidedOnLowerBound,
} from './required-passations.js';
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

function meanByQuestion(passationFeatures, field) {
  const length = Math.max(0, ...passationFeatures.map((features) => features[field].length));
  return Array.from({ length }, (_, questionIndex) =>
    mean(passationFeatures.map((features) => features[field][questionIndex]).filter((value) => value !== undefined)),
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
 * Hypotheses H1.1 and H1.2 that the cell can still pass or fail: the cell is undecided on them
 * (analysis plan, section 5), and is completed in the second round.
 * @param {object} intervals
 * @param {number[]|null} intervals.biasInterval
 * @param {number|null} intervals.precisionLowerBound - one-sided lower bound, used by the H1.2 verdict
 * @param {number[]|null} intervals.precisionInterval - two-sided interval, for its upper bound
 * @param {object} thresholds
 * @returns {string[]}
 */
export function findUndecidedHypotheses({ biasInterval, precisionLowerBound, precisionInterval }, thresholds) {
  return [
    straddles(biasInterval, -thresholds.bias) || straddles(biasInterval, thresholds.bias) ? 'H1.1' : null,
    isPrecisionUndecided({ precisionLowerBound, precisionInterval }, thresholds) ? 'H1.2' : null,
  ].filter((hypothesis) => hypothesis !== null);
}

/**
 * Passations the cell would need for each of its undecided hypotheses to be decided, assuming the observed values stay
 * the same (H1.1: mean error and its spread; H1.2: share of precise passations); null beyond 50 000.
 * @param {{ undecidedHypotheses: string[], biasInterval: number[]|null, precisionShare: number|null, n: number }} cellStatistics
 * @param {object} thresholds
 * @returns {Object<string, number|null>} keyed by undecided hypothesis, empty when none
 */
export function estimateCellPassationsToDecide({ undecidedHypotheses, biasInterval, precisionShare, n }, thresholds) {
  const estimators = {
    'H1.1': () =>
      combineRequiredPassations(
        [-thresholds.bias, thresholds.bias]
          .filter((threshold) => straddles(biasInterval, threshold))
          .map((threshold) => estimatePassationsForMean({ interval: biasInterval, threshold, numberOfPassations: n })),
      ),
    'H1.2': () =>
      estimatePassationsForProportion({
        share: precisionShare,
        numberOfPassations: n,
        isDecided: isDecidedOnLowerBound({ threshold: thresholds.precisionShare, confidence: thresholds.confidence }),
      }),
  };
  return Object.fromEntries(undecidedHypotheses.map((hypothesis) => [hypothesis, estimators[hypothesis]()]));
}

/**
 * Statistics of one cell (analysis plan, section 3): indicators, intervals, verdicts and undecided hypotheses,
 * exact (rounded only for the output files, see `roundCellStatistics`).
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
    'H1.3': overlaps(coverageInterval, thresholds.coverage),
    'H1.5': inSlopeZone && slopeInterval !== null ? slopeInterval[1] < thresholds.slope : null,
  };

  const undecidedHypotheses = findUndecidedHypotheses(
    { biasInterval, precisionLowerBound, precisionInterval },
    thresholds,
  );
  const precisionShare = numberOfCompletedPassations === 0 ? null : preciseCount / numberOfCompletedPassations;

  return {
    cellKey,
    cell: { ...cell },
    n: numberOfCompletedPassations,
    bias: meanError,
    biasInterval,
    precisionShare,
    precisionLowerBound,
    precisionInterval,
    coverage: numberOfCompletedPassations === 0 ? null : coveredCount / numberOfCompletedPassations,
    coverageInterval,
    slope: mean(slopes),
    slopeInterval,
    inSlopeZone,
    verdicts,
    passed: DECISIVE_HYPOTHESES.every((hypothesis) => verdicts[hypothesis]),
    failedHypotheses: DECISIVE_HYPOTHESES.filter((hypothesis) => !verdicts[hypothesis]),
    undecidedHypotheses,
    passationsToDecide: estimateCellPassationsToDecide(
      { undecidedHypotheses, biasInterval, precisionShare, n: numberOfCompletedPassations },
      thresholds,
    ),
    sdEstimate: sdError,
    meanSquaredError: meanError === null || sdError === null ? null : meanError ** 2 + sdError ** 2,
    errorRateRatio:
      sdError === null || sdError === 0
        ? null
        : mean(completedPassations.map((features) => features.finalErrorRate)) / sdError,
    errorQuantiles: {
      q05: quantile(errors, 0.05),
      median: quantile(errors, 0.5),
      q95: quantile(errors, 0.95),
    },
    meanDeltaByQuestion: meanByQuestion(passationFeatures, 'deltas'),
    meanAbsoluteErrorByQuestion: meanByQuestion(passationFeatures, 'absoluteErrors'),
  };
}

function roundInterval(interval) {
  return interval === null ? null : interval.map((bound) => round(bound));
}

/**
 * Statistics of a cell rounded for the output files; decisions are taken on the exact values beforehand,
 * so that a value rounded onto a threshold never changes a verdict.
 * @param {object} cellStatistics - see `summarizeCell`
 * @returns {object}
 */
export function roundCellStatistics(cellStatistics) {
  return {
    ...cellStatistics,
    bias: round(cellStatistics.bias),
    biasInterval: roundInterval(cellStatistics.biasInterval),
    precisionShare: round(cellStatistics.precisionShare),
    precisionLowerBound: round(cellStatistics.precisionLowerBound),
    precisionInterval: roundInterval(cellStatistics.precisionInterval),
    coverage: round(cellStatistics.coverage),
    coverageInterval: roundInterval(cellStatistics.coverageInterval),
    slope: round(cellStatistics.slope),
    slopeInterval: roundInterval(cellStatistics.slopeInterval),
    sdEstimate: round(cellStatistics.sdEstimate),
    meanSquaredError: round(cellStatistics.meanSquaredError),
    errorRateRatio: round(cellStatistics.errorRateRatio),
    errorQuantiles: Object.fromEntries(
      Object.entries(cellStatistics.errorQuantiles).map(([name, value]) => [name, round(value)]),
    ),
    meanDeltaByQuestion: cellStatistics.meanDeltaByQuestion.map((value) => round(value)),
    meanAbsoluteErrorByQuestion: cellStatistics.meanAbsoluteErrorByQuestion.map((value) => round(value)),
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
