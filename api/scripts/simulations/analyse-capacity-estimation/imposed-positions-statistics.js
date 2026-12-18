import { findHeldCapacityRange } from './decisions.js';
import { UNSERVED_CAUSES } from './imposed-positions.js';
import { overlaps, straddles } from './intervals.js';
import { computePairedCost, pairPassations } from './pairing.js';
import { estimatePassationsForMean } from './required-passations.js';
import { computeClopperPearsonInterval, computeMeanConfidenceInterval, mean, quantile } from './statistics.js';

export const FAMILY_2_DECISIVE_HYPOTHESES = Object.freeze(['H2.1', 'H2.2', 'H2.3']);

function share(count, total) {
  return total === 0 ? null : count / total;
}

/**
 * I1 by imposed position: positions reached by the passations, and share served by the profile.
 * @param {object[]} reachedPositions - `imposedPositions` of every passation of the cell
 * @param {number[]} positions
 * @returns {{ position: number, reached: number, served: number, servedShare: number|null }[]}
 */
export function summarizeServedPositions(reachedPositions, positions) {
  return positions.map((position) => {
    const atPosition = reachedPositions.filter((reached) => reached.position === position);
    const servedCount = atPosition.filter(({ served }) => served).length;
    return {
      position,
      reached: atPosition.length,
      served: servedCount,
      servedShare: share(servedCount, atPosition.length),
    };
  });
}

/**
 * I5: imposed positions not served, by cause.
 * @param {object[]} reachedPositions
 * @returns {Record<string, number>}
 */
export function countUnservedByCause(reachedPositions) {
  return Object.fromEntries(
    Object.values(UNSERVED_CAUSES).map((cause) => [
      cause,
      reachedPositions.filter((reached) => !reached.served && reached.cause === cause).length,
    ]),
  );
}

function isCovered({ error, finalErrorRate }, thresholds) {
  return Math.abs(error) <= thresholds.coverageMultiplier * finalErrorRate;
}

/**
 * Descriptive comparison of family 2 with family 1 (analysis plan of family 2, section 3): bias, share within ±1
 * and coverage, computed on the paired passations only, so that both families are read on the same draws.
 * @param {{ error: number, finalErrorRate: number }[]} passationFeatures - completed passations
 * @param {object} thresholds
 * @returns {{ n: number, bias: number|null, precisionShare: number|null, coverage: number|null }}
 */
export function summarizeErrors(passationFeatures, thresholds) {
  const errors = passationFeatures.map(({ error }) => error);
  return {
    n: errors.length,
    bias: mean(errors),
    precisionShare: share(errors.filter((error) => Math.abs(error) < thresholds.precisionError).length, errors.length),
    coverage: share(passationFeatures.filter((features) => isCovered(features, thresholds)).length, errors.length),
  };
}

/**
 * Statistics of one family 2 cell (analysis plan of family 2, section 3), exact values:
 * I1 positions served, I2 paired cost and non-inferiority, I3 coverage, I4 profile skills seen, I5 causes.
 * @param {object} params
 * @param {object[]} params.passationFeatures - family 2 cell: `toPassationFeatures` and `toImposedPositionFeatures` fields
 * @param {object[]} params.referencePassationFeatures - paired family 1 cell (`passationIndex`, `seed`, `error`, `finalErrorRate`)
 * @param {number[]} params.positions
 * @param {object} params.thresholds - FAMILY_2_THRESHOLDS
 * @returns {object}
 */
export function summarizeImposedPositionsCell({
  passationFeatures,
  referencePassationFeatures,
  positions,
  thresholds,
}) {
  const { cell, cellKey } = passationFeatures[0];
  const completedPassations = passationFeatures.filter(({ error }) => error !== null);
  const reachedPositions = completedPassations.flatMap(({ imposedPositions }) => imposedPositions);
  const servedCount = reachedPositions.filter(({ served }) => served).length;
  const servedShare = share(servedCount, reachedPositions.length);

  const { pairs, unpairedIndexes, seedMismatchIndexes } = pairPassations({
    passations: completedPassations,
    referencePassations: referencePassationFeatures.filter(({ error }) => error !== null),
  });
  const costs = pairs.map(computePairedCost);
  const costInterval = computeMeanConfidenceInterval(costs, thresholds.confidence);

  const coveredCount = completedPassations.filter((features) => isCovered(features, thresholds)).length;
  const coverageInterval =
    completedPassations.length === 0
      ? null
      : computeClopperPearsonInterval(coveredCount, completedPassations.length, thresholds.confidence);
  const profileSkillsSeen = completedPassations.map((features) => features.profileSkillsSeen);

  const verdicts = {
    'H2.1': servedShare !== null && servedShare >= thresholds.servedShare,
    'H2.2': costInterval !== null && costInterval[1] < thresholds.nonInferiorityMargin,
    'H2.3': overlaps(coverageInterval, thresholds.coverage),
  };
  const undecidedHypotheses =
    verdicts['H2.1'] && straddles(costInterval, thresholds.nonInferiorityMargin) ? ['H2.2'] : [];

  return {
    cellKey,
    cell: { ...cell },
    n: completedPassations.length,
    servedShare,
    servedByPosition: summarizeServedPositions(reachedPositions, positions),
    unservedByCause: countUnservedByCause(reachedPositions),
    meanImposedDifficulty: mean(reachedPositions.map(({ difficulty }) => difficulty)),
    pairing: {
      numberOfPairs: pairs.length,
      unpairedIndexes,
      seedMismatchIndexes,
    },
    meanCost: mean(costs),
    costInterval,
    coverage: share(coveredCount, completedPassations.length),
    coverageInterval,
    profileSkillsSeen: {
      mean: mean(profileSkillsSeen),
      median: quantile(profileSkillsSeen, 0.5),
      q10: quantile(profileSkillsSeen, 0.1),
      q90: quantile(profileSkillsSeen, 0.9),
    },
    family2: summarizeErrors(
      pairs.map(({ passation }) => passation),
      thresholds,
    ),
    family1: summarizeErrors(
      pairs.map(({ reference }) => reference),
      thresholds,
    ),
    verdicts,
    passed: FAMILY_2_DECISIVE_HYPOTHESES.every((hypothesis) => verdicts[hypothesis]),
    failedHypotheses: FAMILY_2_DECISIVE_HYPOTHESES.filter((hypothesis) => !verdicts[hypothesis]),
    // H2.1 is a finding (one unserved position fails the cell) and H2.3 follows the overlap rule of H1.3:
    // only H2.2 can call for more passations, and not for a cell already failed on H2.1 (decided on 2026-12-10, C1)
    undecidedHypotheses,
    // passations the cell would need for H2.2 to be decided, the mean cost and its spread staying the same
    passationsToDecide: Object.fromEntries(
      undecidedHypotheses.map((hypothesis) => [
        hypothesis,
        estimatePassationsForMean({
          interval: costInterval,
          threshold: thresholds.nonInferiorityMargin,
          numberOfPassations: pairs.length,
        }),
      ]),
    ),
  };
}

/**
 * Decision for one target profile (analysis plan of family 2, section 4, decided on 2026-12-11): acceptable when every
 * cell passes on the validity range of family 1 for the same setting; the failures outside that range are listed,
 * out of the verdict (the reference itself does not hold there). Without a range in family 1, not acceptable.
 * @param {object[]} cellsOfProfile - results of `summarizeImposedPositionsCell` for one profile and one setting
 * @param {[number, number]|null} referenceRange - validity range of family 1 for the setting of the profile cells
 * @returns {{ targetProfileId: string, setting: { initialCapacity: number, variationPercent: number }, acceptable: boolean, heldRange: [number, number]|null, referenceRange: [number, number]|null, failures: { capacity: number, failedHypotheses: string[], insideReferenceRange: boolean }[] }}
 */
export function summarizeTargetProfileCells(cellsOfProfile, referenceRange) {
  const isInsideReferenceRange = (capacity) =>
    referenceRange !== null && capacity >= referenceRange[0] && capacity <= referenceRange[1];
  const failures = cellsOfProfile
    .filter(({ passed }) => !passed)
    .toSorted((first, second) => first.cell.capacity - second.cell.capacity)
    .map(({ cell, failedHypotheses }) => ({
      capacity: cell.capacity,
      failedHypotheses,
      insideReferenceRange: isInsideReferenceRange(cell.capacity),
    }));
  return {
    targetProfileId: cellsOfProfile[0].cell.targetProfileId,
    setting: {
      initialCapacity: cellsOfProfile[0].cell.initialCapacity,
      variationPercent: cellsOfProfile[0].cell.variationPercent,
    },
    acceptable: referenceRange !== null && failures.every(({ insideReferenceRange }) => !insideReferenceRange),
    heldRange: findHeldCapacityRange(cellsOfProfile),
    referenceRange,
    failures,
  };
}
