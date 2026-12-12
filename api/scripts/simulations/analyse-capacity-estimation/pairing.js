import { buildCellKey } from '../simulate-capacity-estimation/cells.js';

/**
 * Key of the family 1 cell paired with a family 2 cell: same cell without its target profile
 * (same true capacity, same starting capacity, same variationPercent).
 * @param {object} cell - family 2 cell
 * @returns {string}
 */
export function toReferenceCellKey(cell) {
  const referenceCell = Object.fromEntries(Object.entries(cell).filter(([key]) => key !== 'targetProfileId'));
  return buildCellKey(referenceCell);
}

/**
 * Pairs the passations of a family 2 cell with those of its family 1 cell, by passation number.
 * Paired passations share their seed (it depends only on θ and the passation number): a different seed is an error.
 * @param {object} params
 * @param {{ passationIndex: number, seed: number }[]} params.passations - family 2 cell
 * @param {{ passationIndex: number, seed: number }[]} params.referencePassations - family 1 cell
 * @returns {{ pairs: { passation: object, reference: object }[], unpairedIndexes: number[], seedMismatchIndexes: number[] }}
 */
export function pairPassations({ passations, referencePassations }) {
  const referenceByIndex = new Map(referencePassations.map((reference) => [reference.passationIndex, reference]));
  const withReference = passations.map((passation) => ({
    passation,
    reference: referenceByIndex.get(passation.passationIndex) ?? null,
  }));
  const pairs = withReference.filter(
    ({ passation, reference }) => reference !== null && reference.seed === passation.seed,
  );
  return {
    pairs,
    unpairedIndexes: withReference
      .filter(({ reference }) => reference === null)
      .map(({ passation }) => passation.passationIndex),
    seedMismatchIndexes: withReference
      .filter(({ passation, reference }) => reference !== null && reference.seed !== passation.seed)
      .map(({ passation }) => passation.passationIndex),
  };
}

/**
 * Cost of the imposed positions for one pair (I2): dᵢ = |eᵢ| − |e'ᵢ|, positive when family 2 estimates worse.
 * @param {{ passation: { error: number }, reference: { error: number } }} pair
 * @returns {number}
 */
export function computePairedCost({ passation, reference }) {
  return Math.abs(passation.error) - Math.abs(reference.error);
}
