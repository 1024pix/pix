import { createAnswerPicker, createChallengePicker } from './pickers.js';
import { buildPassationSeed, buildStreamSeed, createSeededRandom } from './seeded-random.js';

const ANSWER_STREAM = 'answers';
const CHALLENGE_STREAM = 'challenges';

/**
 * Builds the seeded draws of one passation: the same capacity and passation index always give the same passation.
 * Answers and challenges use separate streams of the passation seed.
 * @param {object} params
 * @param {number} params.capacity - simulated candidate capacity
 * @param {number} params.passationIndex - index of the passation in the series
 * @param {number} params.probabilityToPickChallenge - probability to pick the most informative challenge
 * @returns {{ seed: number, pickAnswerStatus: Function, pickChallenge: Function }}
 */
export function createSeededPassationPickers({ capacity, passationIndex, probabilityToPickChallenge }) {
  const seed = buildPassationSeed({ capacity, passationIndex });
  return {
    seed,
    pickAnswerStatus: createAnswerPicker({
      capacity,
      nextRandom: createSeededRandom(buildStreamSeed({ passationSeed: seed, streamName: ANSWER_STREAM })),
    }),
    pickChallenge: createChallengePicker({
      probabilityToPickChallenge,
      nextRandom: createSeededRandom(buildStreamSeed({ passationSeed: seed, streamName: CHALLENGE_STREAM })),
    }),
  };
}
