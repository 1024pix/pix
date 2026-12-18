import { computeSuccessProbability } from './pickers.js';

// bracket of the bisection: θ̂ never leaves [-9, 8.775] (posterior grid of flash.js), the threshold is well inside
const SEARCH_BOUNDS = Object.freeze([-20, 20]);
const SEARCH_TOLERANCE = 1e-9;
const MAXIMUM_ITERATIONS = 200;

/**
 * The `share` easiest challenges of the bank, by calibrated difficulty (the skill level is never read).
 * The count is rounded up, so that at least `share` of the bank is kept, and at least one challenge.
 * @param {{ challenges: { difficulty: number, discriminant: number }[], share: number }} params
 * @returns {{ difficulty: number, discriminant: number }[]} sorted by increasing difficulty
 */
export function selectEasiestChallenges({ challenges, share }) {
  if (challenges.length === 0) {
    throw new Error('Cannot compute the early stop threshold of an empty bank');
  }
  const count = Math.max(1, Math.ceil(challenges.length * share));
  return challenges.toSorted((first, second) => first.difficulty - second.difficulty).slice(0, count);
}

/**
 * Mean 2PL success probability of challenges for a capacity.
 * @param {{ challenges: { difficulty: number, discriminant: number }[], capacity: number }} params
 * @returns {number}
 */
export function computeMeanSuccessProbability({ challenges, capacity }) {
  const total = challenges.reduce(
    (sum, { difficulty, discriminant }) => sum + computeSuccessProbability({ capacity, difficulty, discriminant }),
    0,
  );
  return total / challenges.length;
}

/**
 * Capacity where the mean success probability of the challenges equals `successRate`, by bisection
 * (the mean probability increases with the capacity, calibrated discriminants being positive).
 * @param {{ challenges: { difficulty: number, discriminant: number }[], successRate: number }} params
 * @returns {number}
 */
export function findCapacityForSuccessRate({ challenges, successRate }) {
  let [low, high] = SEARCH_BOUNDS;
  const meanAt = (capacity) => computeMeanSuccessProbability({ challenges, capacity });
  if (meanAt(low) > successRate || meanAt(high) < successRate) {
    throw new Error(`No capacity in [${low}, ${high}] gives a mean success probability of ${successRate}`);
  }
  for (let iteration = 0; iteration < MAXIMUM_ITERATIONS && high - low > SEARCH_TOLERANCE; iteration++) {
    const middle = (low + high) / 2;
    if (meanAt(middle) < successRate) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
}

/**
 * θ_seuil of the early stop (family 3 sheet, section 4.1): capacity where the mean 2PL success probability of the
 * `easiestShare` easiest challenges (calibrated difficulty) equals `successRate`, with what the check needs.
 * @param {object} params
 * @param {{ difficulty: number, discriminant: number }[]} params.challenges - simulated bank (`banque.json`)
 * @param {number} params.easiestShare - e.g. 0.1
 * @param {number} params.successRate - e.g. 0.15
 * @returns {{ thetaThreshold: number, easiestShare: number, successRate: number, numberOfEasiestChallenges: number, highestEasiestDifficulty: number }}
 */
export function computeEarlyStopThreshold({ challenges, easiestShare, successRate }) {
  const easiestChallenges = selectEasiestChallenges({ challenges, share: easiestShare });
  return {
    thetaThreshold: findCapacityForSuccessRate({ challenges: easiestChallenges, successRate }),
    easiestShare,
    successRate,
    numberOfEasiestChallenges: easiestChallenges.length,
    highestEasiestDifficulty: easiestChallenges.at(-1).difficulty,
  };
}
