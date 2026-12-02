import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { mean } from './statistics.js';

function omitKey(object, omittedKey) {
  return Object.fromEntries(Object.entries(object).filter(([key]) => key !== omittedKey));
}

/**
 * Setting of a cell: every cell parameter except the true capacity.
 * @param {object} cell
 * @returns {object}
 */
export function toSetting(cell) {
  return omitKey(cell, 'capacity');
}

/**
 * `cellules-a-completer.json` of the intermediate analysis (format read by the second round: `{ cellKeys }`).
 * @param {object[]} cellStatistics
 * @returns {{ cellKeys: string[], cells: { cellKey: string, undecidedHypotheses: string[] }[] }}
 */
export function buildCellsToComplete(cellStatistics) {
  const undecidedCells = cellStatistics.filter((cell) => cell.undecidedHypotheses.length > 0);
  return {
    cellKeys: undecidedCells.map((cell) => cell.cellKey),
    cells: undecidedCells.map(({ cellKey, undecidedHypotheses }) => ({ cellKey, undecidedHypotheses })),
  };
}

/**
 * Largest range of true capacities containing 0 where every cell passes; null when the cell θ = 0 fails.
 * @param {object[]} cellsOfSetting
 * @returns {[number, number]|null}
 */
export function findHeldCapacityRange(cellsOfSetting) {
  const sortedCells = cellsOfSetting.toSorted((first, second) => first.cell.capacity - second.cell.capacity);
  const zeroIndex = sortedCells.findIndex((cell) => cell.cell.capacity === 0);
  if (zeroIndex === -1 || !sortedCells[zeroIndex].passed) {
    return null;
  }
  let lowIndex = zeroIndex;
  let highIndex = zeroIndex;
  while (lowIndex > 0 && sortedCells[lowIndex - 1].passed) lowIndex--;
  while (highIndex < sortedCells.length - 1 && sortedCells[highIndex + 1].passed) highIndex++;
  return [sortedCells[lowIndex].cell.capacity, sortedCells[highIndex].cell.capacity];
}

/**
 * Summary of one setting: acceptable, held range, limiting hypotheses, mean squared error over the held range.
 * @param {object[]} cellsOfSetting - statistics of the cells of one setting
 * @param {object} currentSetting
 * @returns {object}
 */
export function summarizeSetting(cellsOfSetting, currentSetting) {
  const setting = toSetting(cellsOfSetting[0].cell);
  const heldRange = findHeldCapacityRange(cellsOfSetting);
  const cellsInRange = heldRange
    ? cellsOfSetting.filter((cell) => cell.cell.capacity >= heldRange[0] && cell.cell.capacity <= heldRange[1])
    : [];
  const slopeZoneCells = cellsOfSetting.filter((cell) => cell.inSlopeZone);
  const meanSquaredErrors = cellsInRange.map((cell) => cell.meanSquaredError).filter((value) => value !== null);
  return {
    settingKey: buildCellKey(setting),
    setting,
    isCurrent: buildCellKey(setting) === buildCellKey(currentSetting),
    acceptable: cellsOfSetting.every((cell) => cell.passed),
    heldRange,
    heldRangeWidth: heldRange ? heldRange[1] - heldRange[0] : null,
    meanSquaredErrorInRange: meanSquaredErrors.length === 0 ? null : Number(mean(meanSquaredErrors).toFixed(4)),
    failures: cellsOfSetting
      .filter((cell) => !cell.passed)
      .map((cell) => ({ capacity: cell.cell.capacity, failedHypotheses: cell.failedHypotheses }))
      .toSorted((first, second) => first.capacity - second.capacity),
    slopeHeld: {
      held: slopeZoneCells.filter((cell) => cell.verdicts['H1.5'] === true).length,
      zone: slopeZoneCells.length,
    },
  };
}

/**
 * Summary of every setting.
 * @param {object[]} cellStatistics
 * @param {object} currentSetting
 * @returns {object[]}
 */
export function summarizeSettings(cellStatistics, currentSetting) {
  return [...Map.groupBy(cellStatistics, (cell) => buildCellKey(toSetting(cell.cell))).values()].map((cellsOfSetting) =>
    summarizeSetting(cellsOfSetting, currentSetting),
  );
}

/**
 * Retained setting (rule decided on 2026-11-30, confirmed on 2026-12-01):
 * 1. the current one if acceptable; 2. otherwise the largest held range; 3. on a tie, the smallest mean squared error.
 * No setting is retained when none holds θ = 0.
 * @param {object[]} settingSummaries
 * @returns {{ settingKey: string|null, ruleStep: number|null, reason: string }}
 */
export function chooseRetainedSetting(settingSummaries) {
  const currentSetting = settingSummaries.find((summary) => summary.isCurrent);
  if (currentSetting?.acceptable) {
    return { settingKey: currentSetting.settingKey, ruleStep: 1, reason: 'Paramétrage actuel acceptable' };
  }
  const settingsWithRange = settingSummaries.filter((summary) => summary.heldRange !== null);
  if (settingsWithRange.length === 0) {
    return { settingKey: null, ruleStep: null, reason: 'Aucun paramétrage ne tient θ = 0 : rien à retenir' };
  }
  const largestWidth = Math.max(...settingsWithRange.map((summary) => summary.heldRangeWidth));
  const widestSettings = settingsWithRange.filter((summary) => summary.heldRangeWidth === largestWidth);
  if (widestSettings.length === 1) {
    return { settingKey: widestSettings[0].settingKey, ruleStep: 2, reason: 'Plus grande plage tenue' };
  }
  const [bestSetting] = widestSettings.toSorted(
    (first, second) => (first.meanSquaredErrorInRange ?? Infinity) - (second.meanSquaredErrorInRange ?? Infinity),
  );
  return {
    settingKey: bestSetting.settingKey,
    ruleStep: 3,
    reason: 'Plus grande plage tenue, à égalité : plus petite erreur quadratique moyenne',
  };
}

/**
 * H1.4: spread of the mean biases between starting capacities, at the same other settings and true capacity.
 * @param {object[]} cellStatistics
 * @param {object} thresholds
 * @returns {{ groupKey: string, capacity: number, spread: number, withinThreshold: boolean }[]}
 */
export function computeDepartureSpreads(cellStatistics, thresholds) {
  const groups = Map.groupBy(
    cellStatistics.filter((cell) => cell.bias !== null),
    (cell) => {
      return buildCellKey(omitKey(cell.cell, 'initialCapacity'));
    },
  );
  return [...groups.entries()].map(([groupKey, cells]) => {
    const biases = cells.map((cell) => cell.bias);
    const spread = Number((Math.max(...biases) - Math.min(...biases)).toFixed(4));
    return {
      groupKey,
      capacity: cells[0].cell.capacity,
      spread,
      withinThreshold: spread <= thresholds.departureSpread,
    };
  });
}
