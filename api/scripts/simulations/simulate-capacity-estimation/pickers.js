const PERCENT = 100;

/**
 * 2PL success probability, same formula as `pickAnswerStatusForCapacity`.
 * @param {{ capacity: number, difficulty: number, discriminant: number }} params
 * @returns {number}
 */
export function computeSuccessProbability({ capacity, difficulty, discriminant }) {
  return 1 / (1 + Math.exp(-discriminant * (capacity - difficulty)));
}

/**
 * Same draw as `pickAnswerStatusForCapacity`, with injected randomness.
 * @param {{ capacity: number, nextRandom: () => number }} params
 * @returns {({ nextChallenge }) => 'ok' | 'ko'}
 */
export function createAnswerPicker({ capacity, nextRandom }) {
  return function pickAnswerStatus({ nextChallenge }) {
    const successProbability = computeSuccessProbability({
      capacity,
      difficulty: nextChallenge.difficulty,
      discriminant: nextChallenge.discriminant,
    });
    return successProbability > nextRandom() ? 'ok' : 'ko';
  };
}

/**
 * Same logic as `random.binaryTreeRandom`, with injected randomness.
 * @param {{ probability: number, length: number, nextRandom: () => number }} params
 * @returns {number} index in [0, length - 1]
 */
export function pickBinaryTreeIndex({ probability, length, nextRandom }) {
  if (length === 1) {
    return 0;
  }
  if (nextRandom() * PERCENT < probability) {
    return 0;
  }
  return 1 + pickBinaryTreeIndex({ probability, length: length - 1, nextRandom });
}

/**
 * Same logic as `pickChallengeService.getChallengePicker`, with injected randomness.
 * With no possible challenge, returns `undefined` without drawing (the simulation stops).
 * @param {{ probabilityToPickChallenge: number, nextRandom: () => number }} params
 */
export function createChallengePicker({ probabilityToPickChallenge, nextRandom }) {
  return function pickChallenge({ possibleChallenges }) {
    if (possibleChallenges.length === 0) {
      return undefined;
    }
    const challengeIndex = pickBinaryTreeIndex({
      probability: probabilityToPickChallenge,
      length: possibleChallenges.length,
      nextRandom,
    });
    return possibleChallenges[challengeIndex];
  };
}
