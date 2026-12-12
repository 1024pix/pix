import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { computeMeanConfidenceInterval, mean, round } from './statistics.js';

// true capacities of the I4 curve « ē according to the start » (analysis plan, section 6), kept when in the grid
export const DEPARTURE_CURVE_CAPACITIES = Object.freeze([-6, -3, 0, 3, 6]);

function withoutInitialCapacity(cell) {
  return Object.fromEntries(Object.entries(cell).filter(([key]) => key !== 'initialCapacity'));
}

/**
 * Key of a departure group: every cell parameter except the starting capacity (θ, variationPercent…).
 * @param {object} cell
 * @returns {string}
 */
export function toDepartureGroupKey(cell) {
  return buildCellKey(withoutInitialCapacity(cell));
}

function toErrorsByPassationIndex(passationFeatures) {
  return new Map(
    passationFeatures
      .filter((features) => features.error !== null)
      .map((features) => [features.passationIndex, features.error]),
  );
}

/**
 * Passation indexes simulated at every start: the seed depends only on θ and the passation index,
 * so the same index gives the same candidate (paired passations).
 * @param {Map<number, number>[]} errorsByStart - errors by passation index, one map per start
 * @returns {number[]} sorted
 */
export function findPairedPassationIndexes(errorsByStart) {
  const [firstStartErrors, ...otherStartsErrors] = errorsByStart;
  return [...firstStartErrors.keys()]
    .filter((passationIndex) => otherStartsErrors.every((startErrors) => startErrors.has(passationIndex)))
    .toSorted((first, second) => first - second);
}

function summarizeGroup(groupFeatures, thresholds) {
  const starts = [...Map.groupBy(groupFeatures, (features) => features.cell.initialCapacity).entries()]
    .map(([initialCapacity, startFeatures]) => ({
      initialCapacity,
      errorsByPassationIndex: toErrorsByPassationIndex(startFeatures),
    }))
    .toSorted((first, second) => first.initialCapacity - second.initialCapacity);
  const pairedIndexes = findPairedPassationIndexes(starts.map((start) => start.errorsByPassationIndex));
  const meanErrors = starts.map((start) => ({
    initialCapacity: start.initialCapacity,
    meanError: mean(pairedIndexes.map((passationIndex) => start.errorsByPassationIndex.get(passationIndex))),
  }));
  const groupCell = withoutInitialCapacity(groupFeatures[0].cell);
  if (starts.length < 2 || pairedIndexes.length === 0) {
    return { groupKey: toDepartureGroupKey(groupCell), cell: groupCell, numberOfPairs: pairedIndexes.length };
  }
  const highestStart = meanErrors.reduce((highest, start) => (start.meanError > highest.meanError ? start : highest));
  const lowestStart = meanErrors.reduce((lowest, start) => (start.meanError < lowest.meanError ? start : lowest));
  const highestErrors = starts.find((start) => start.initialCapacity === highestStart.initialCapacity);
  const lowestErrors = starts.find((start) => start.initialCapacity === lowestStart.initialCapacity);
  const pairedDifferences = pairedIndexes.map(
    (passationIndex) =>
      highestErrors.errorsByPassationIndex.get(passationIndex) -
      lowestErrors.errorsByPassationIndex.get(passationIndex),
  );
  const spread = highestStart.meanError - lowestStart.meanError;
  return {
    groupKey: toDepartureGroupKey(groupCell),
    cell: groupCell,
    numberOfPairs: pairedIndexes.length,
    meanErrors,
    highestStart: highestStart.initialCapacity,
    lowestStart: lowestStart.initialCapacity,
    spread,
    spreadInterval: computeMeanConfidenceInterval(pairedDifferences, thresholds.confidence),
    withinThreshold: spread <= thresholds.departureSpread,
  };
}

/**
 * I4 (analysis plan, section 3), for each θ and other settings: mean errors of the starts on the paired passations
 * (same passation indexes at every start), spread max − min, and 95 % Student interval of the paired differences
 * between the two extreme starts. Exact values: see `roundDepartureEffect` for the output files.
 * @param {object[]} passationFeatures - see `toPassationFeatures`
 * @param {{ departureSpread: number, confidence: number }} thresholds
 * @returns {object[]} one entry per group; without `spread` when fewer than 2 starts or no paired passation
 */
export function computeDepartureEffects(passationFeatures, thresholds) {
  return [...Map.groupBy(passationFeatures, (features) => toDepartureGroupKey(features.cell)).values()].map(
    (groupFeatures) => summarizeGroup(groupFeatures, thresholds),
  );
}

/**
 * Departure effect rounded for the output files, the verdict being taken on the exact spread.
 * @param {object} departureEffect - see `computeDepartureEffects`
 * @returns {object}
 */
export function roundDepartureEffect(departureEffect) {
  if (departureEffect.spread === undefined) {
    return { ...departureEffect, spread: null, spreadInterval: null, withinThreshold: null };
  }
  return {
    ...departureEffect,
    meanErrors: departureEffect.meanErrors.map((start) => ({ ...start, meanError: round(start.meanError) })),
    spread: round(departureEffect.spread),
    spreadInterval: departureEffect.spreadInterval?.map((bound) => round(bound)) ?? null,
  };
}

/**
 * True capacities of a validity band where H1.4 is signalled (spread above the threshold), for one setting
 * (analysis plan, section 4).
 * @param {{ heldRange: [number, number]|null, setting: object }} settingSummary
 * @param {object[]} departureEffects - see `computeDepartureEffects`
 * @returns {number[]} sorted
 */
export function findDepartureAlerts(settingSummary, departureEffects) {
  if (!settingSummary.heldRange) {
    return [];
  }
  const [low, high] = settingSummary.heldRange;
  const settingWithoutStart = withoutInitialCapacity(settingSummary.setting);
  return departureEffects
    .filter(
      (effect) =>
        effect.withinThreshold === false &&
        effect.cell.capacity >= low &&
        effect.cell.capacity <= high &&
        Object.entries(settingWithoutStart).every(([key, value]) => effect.cell[key] === value),
    )
    .map((effect) => effect.cell.capacity)
    .toSorted((first, second) => first - second);
}
