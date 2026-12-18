/**
 * Stable key of a cell, e.g. `capacity=-7_initialCapacity=-3_variationPercent=0.5`
 * (every grid key, sorted).
 * @param {object} cell
 * @returns {string}
 */
export function buildCellKey(cell) {
  return Object.keys(cell)
    .toSorted()
    .map((key) => `${key}=${cell[key]}`)
    .join('_');
}

/**
 * Cells to complete (second round).
 * @param {object[]} cells
 * @param {string[]} cellKeys
 * @returns {object[]}
 */
export function selectCells(cells, cellKeys) {
  const selectedCellKeys = new Set(cellKeys);
  return cells.filter((cell) => selectedCellKeys.has(buildCellKey(cell)));
}
