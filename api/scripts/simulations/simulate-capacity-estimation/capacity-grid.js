import { computeEarlyStopThreshold } from './early-stop-threshold.js';

/**
 * Bounds of the true capacities from the bank: floor of the `rank`-th lowest difficulty
 * and ceil of the `rank`-th highest one, so that a few isolated difficulties do not stretch the grid.
 * @param {{ rank: number, step: number }} bankRange
 * @param {number[]} difficulties - calibrated difficulties of the simulated challenges
 * @returns {{ from: number, to: number, step: number, rank: number, lowDifficulty: number, highDifficulty: number }}
 */
export function computeBankCapacityRange({ rank, step }, difficulties) {
  if (difficulties.length < rank) {
    throw new Error(`The bank has ${difficulties.length} challenges, fewer than the rank ${rank} of the capacity grid`);
  }
  const sortedDifficulties = difficulties.toSorted((first, second) => first - second);
  const lowDifficulty = sortedDifficulties[rank - 1];
  const highDifficulty = sortedDifficulties[sortedDifficulties.length - rank];
  return { from: Math.floor(lowDifficulty), to: Math.ceil(highDifficulty), step, rank, lowDifficulty, highDifficulty };
}

/**
 * Plan with its true capacities resolved: a `{ fromBank: { rank }, step }` grid becomes a `{ from, to, step }` range.
 * The resolved plan is the one recorded in `plan.json`, so that the analysis and a resumed run read the same cells.
 * @param {object} plan - validated simulation plan
 * @param {number[]} difficulties - calibrated difficulties of the simulated challenges
 * @returns {{ plan: object, capacityFromBank: object|null }} capacityFromBank: the computed range, null for a fixed grid
 */
export function resolveCapacityGrid(plan, difficulties) {
  const { capacity } = plan.grid;
  if (!capacity.fromBank) {
    return { plan, capacityFromBank: null };
  }
  const capacityFromBank = computeBankCapacityRange(
    { rank: capacity.fromBank.rank, step: capacity.step },
    difficulties,
  );
  const { from, to, step } = capacityFromBank;
  return { plan: { ...plan, grid: { ...plan.grid, capacity: { from, to, step } } }, capacityFromBank };
}

const THRESHOLD_DECIMALS = 2;

function roundCapacity(capacity) {
  return Number(capacity.toFixed(THRESHOLD_DECIMALS));
}

/**
 * Family 3: the three true capacities where the early stop is judged, θ_seuil − δ, θ_seuil and θ_seuil + δ,
 * θ_seuil being rounded to the hundredth so that the cell keys stay readable.
 * @param {{ thetaThreshold: number, indifferenceZone: number }} params
 * @returns {number[]}
 */
export function computeCapacitiesAroundThreshold({ thetaThreshold, indifferenceZone }) {
  const roundedThreshold = roundCapacity(thetaThreshold);
  return [roundedThreshold - indifferenceZone, roundedThreshold, roundedThreshold + indifferenceZone].map(
    roundCapacity,
  );
}

/**
 * Plan with its true capacities resolved around θ_seuil (family 3): a `{ aroundEarlyStopThreshold }` grid becomes the
 * three capacities where the early stop is judged, computed on the simulated bank.
 * @param {object} plan - validated simulation plan
 * @param {{ difficulty: number, discriminant: number }[]} challenges - calibrated challenges actually simulated
 * @returns {{ plan: object, capacityFromEarlyStopThreshold: object|null }} the computed θ_seuil and capacities, null
 *   for another grid
 */
export function resolveEarlyStopThresholdGrid(plan, challenges) {
  const thresholdRange = plan.grid.capacity.aroundEarlyStopThreshold;
  if (!thresholdRange) {
    return { plan, capacityFromEarlyStopThreshold: null };
  }
  const earlyStopThreshold = computeEarlyStopThreshold({
    challenges,
    easiestShare: thresholdRange.easiestShare,
    successRate: thresholdRange.successRate,
  });
  const capacities = computeCapacitiesAroundThreshold({
    thetaThreshold: earlyStopThreshold.thetaThreshold,
    indifferenceZone: thresholdRange.indifferenceZone,
  });
  return {
    plan: { ...plan, grid: { ...plan.grid, capacity: capacities } },
    capacityFromEarlyStopThreshold: {
      ...earlyStopThreshold,
      indifferenceZone: thresholdRange.indifferenceZone,
      capacities,
    },
  };
}
