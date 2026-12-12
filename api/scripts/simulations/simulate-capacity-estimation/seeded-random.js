const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const UINT32_RANGE = 2 ** 32;

/**
 * 32-bit FNV-1a hash of a string.
 * @param {string} text
 * @returns {number} unsigned 32-bit integer
 */
export function hashToUint32(text) {
  let hash = FNV_OFFSET_BASIS;
  for (const character of text) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

/**
 * Reproducible generator (mulberry32).
 * @param {number} seed - unsigned 32-bit integer
 * @returns {() => number} draws a number in [0, 1[
 */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/**
 * Seed of a passation. Depends only on the true capacity and the passation index,
 * never on the setting nor on the plan: settings and families stay paired (C4).
 * @param {{ capacity: number, passationIndex: number }} params
 * @returns {number}
 */
export function buildPassationSeed({ capacity, passationIndex }) {
  return hashToUint32(`capacity=${capacity}|passationIndex=${passationIndex}`);
}

/**
 * Seed of one random stream of a passation (answers, challenge choice), so that
 * changing a selection setting does not shift the answer draws.
 * @param {{ passationSeed: number, streamName: string }} params
 * @returns {number}
 */
export function buildStreamSeed({ passationSeed, streamName }) {
  return hashToUint32(`${passationSeed}|${streamName}`);
}
