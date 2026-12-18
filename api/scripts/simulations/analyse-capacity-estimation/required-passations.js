import { straddles } from './intervals.js';
import {
  computeClopperPearsonInterval,
  computeClopperPearsonLowerBound,
  computeClopperPearsonUpperBound,
} from './statistics.js';

// passations proposed by steps of 100, at most 50 000: beyond, the observed value is too close to the threshold
export const REQUIRED_PASSATIONS_STEP = 100;
export const MAXIMUM_REQUIRED_PASSATIONS = 50_000;

function roundUpToStep(numberOfPassations) {
  return Math.ceil(numberOfPassations / REQUIRED_PASSATIONS_STEP) * REQUIRED_PASSATIONS_STEP;
}

function withinMaximum(numberOfPassations) {
  return numberOfPassations <= MAXIMUM_REQUIRED_PASSATIONS ? numberOfPassations : null;
}

/**
 * Numbers of passations tried after `fromPassations`, by steps of 100, up to 50 000.
 * @param {number} fromPassations
 * @returns {number[]}
 */
export function listCandidatePassations(fromPassations) {
  const firstStep = roundUpToStep(fromPassations + 1);
  const count = Math.max(0, Math.floor((MAXIMUM_REQUIRED_PASSATIONS - firstStep) / REQUIRED_PASSATIONS_STEP) + 1);
  return Array.from({ length: count }, (_, index) => firstStep + index * REQUIRED_PASSATIONS_STEP);
}

/**
 * Passations needed for a mean interval (Student) to leave the threshold, assuming the observed mean and standard
 * deviation stay the same: the half-width shrinks as 1/√n until it equals the distance from the mean to the threshold.
 * @param {{ interval: [number, number]|null, threshold: number, numberOfPassations: number }} params
 * @returns {number|null} by steps of 100; null when the interval does not contain the threshold, or beyond 50 000
 */
export function estimatePassationsForMean({ interval, threshold, numberOfPassations }) {
  if (!straddles(interval, threshold)) {
    return null;
  }
  const [lowerBound, upperBound] = interval;
  const halfWidth = (upperBound - lowerBound) / 2;
  const distance = Math.abs((lowerBound + upperBound) / 2 - threshold);
  if (distance === 0) {
    return null;
  }
  return withinMaximum(roundUpToStep(numberOfPassations * (halfWidth / distance) ** 2));
}

/**
 * Passations needed for a proportion to be decided, assuming the observed share stays the same: first number of
 * passations (by steps of 100) where `isDecided` holds.
 * @param {{ share: number, numberOfPassations: number, isDecided: (successes: number, total: number) => boolean }} params
 * @returns {number|null} null beyond 50 000
 */
export function estimatePassationsForProportion({ share, numberOfPassations, isDecided }) {
  return (
    listCandidatePassations(numberOfPassations).find((total) => isDecided(Math.round(share * total), total)) ?? null
  );
}

/**
 * Decision of a proportion judged on its one-sided lower bound (H1.2, H3.2): passed when the lower bound reaches the
 * threshold, failed for good when the upper bound (two-sided interval) misses it.
 * @param {{ threshold: number, confidence: number }} params
 * @returns {(successes: number, total: number) => boolean}
 */
export function isDecidedOnLowerBound({ threshold, confidence }) {
  return (successes, total) =>
    computeClopperPearsonLowerBound(successes, total, confidence) >= threshold ||
    computeClopperPearsonInterval(successes, total, confidence)[1] < threshold;
}

/**
 * Decision of a proportion judged on its one-sided upper bound (H3.1): passed when the upper bound stays under the
 * threshold, failed for good when the lower bound (two-sided interval) exceeds it.
 * @param {{ threshold: number, confidence: number }} params
 * @returns {(successes: number, total: number) => boolean}
 */
export function isDecidedOnUpperBound({ threshold, confidence }) {
  return (successes, total) =>
    computeClopperPearsonUpperBound(successes, total, confidence) <= threshold ||
    computeClopperPearsonInterval(successes, total, confidence)[0] > threshold;
}

/**
 * Largest of the passations needed by several hypotheses: all of them decided. Null when one of them is out of reach.
 * @param {(number|null)[]} requiredPassations
 * @returns {number|null}
 */
export function combineRequiredPassations(requiredPassations) {
  return requiredPassations.length === 0 || requiredPassations.includes(null) ? null : Math.max(...requiredPassations);
}
