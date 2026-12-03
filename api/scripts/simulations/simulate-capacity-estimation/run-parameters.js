import { buildCellKey, selectCells } from './cells.js';

// Step E1 of the family 1 simulation plan: θ ∈ {−7, 0, 7}, start −3, variationPercent 0.5, 10 passations
export const SMOKE_TEST = Object.freeze({
  initialCapacity: -3,
  variationPercent: 0.5,
  from: 0,
  to: 10,
});

const MILLISECONDS_PER_SECOND = 1000;

/**
 * Cells of the smoke test (step E1), taken from the plan grid: lowest true capacity, 0 and highest one
 * (the grid can come from the bank, so its bounds are not known in advance).
 * @param {object[]} cells - every cell of the plan
 * @returns {object[]}
 */
export function selectSmokeTestCells(cells) {
  const settingCells = cells.filter(
    (cell) =>
      cell.initialCapacity === SMOKE_TEST.initialCapacity && cell.variationPercent === SMOKE_TEST.variationPercent,
  );
  const settingCapacities = settingCells.map((cell) => cell.capacity);
  const capacities = [...new Set([Math.min(...settingCapacities), 0, Math.max(...settingCapacities)])];
  const smokeTestCells = settingCells.filter((cell) => capacities.includes(cell.capacity));
  if (smokeTestCells.length !== 3) {
    throw new Error(
      `Smoke test needs the cells initialCapacity=${SMOKE_TEST.initialCapacity}, variationPercent=${SMOKE_TEST.variationPercent} at the lowest capacity, 0 and the highest one: ${smokeTestCells.length} found in the plan`,
    );
  }
  return smokeTestCells;
}

/**
 * Cell keys of `cellules-a-completer.json`, written by the intermediate analysis (format: `{ cellKeys: string[] }`).
 * @param {unknown} cellsToCompleteJson
 * @returns {string[]}
 */
export function parseCellsToComplete(cellsToCompleteJson) {
  const cellKeys = cellsToCompleteJson?.cellKeys;
  if (!Array.isArray(cellKeys) || cellKeys.some((cellKey) => typeof cellKey !== 'string')) {
    throw new Error('Invalid cells to complete: expected { "cellKeys": string[] }');
  }
  return cellKeys;
}

/**
 * Cells simulated by a run: smoke test cells, cells to complete (second round), or every cell.
 * @param {{ cells: object[], smokeTest: boolean, cellKeysToComplete?: string[]|null }} params
 * @returns {object[]}
 */
export function resolveRunCells({ cells, smokeTest, cellKeysToComplete = null }) {
  if (smokeTest && cellKeysToComplete) {
    throw new Error('A smoke test cannot complete the cells of an analysis');
  }
  if (smokeTest) {
    return selectSmokeTestCells(cells);
  }
  if (!cellKeysToComplete) {
    return cells;
  }
  const selectedCells = selectCells(cells, cellKeysToComplete);
  const knownCellKeys = new Set(cells.map(buildCellKey));
  const unknownCellKeys = cellKeysToComplete.filter((cellKey) => !knownCellKeys.has(cellKey));
  if (unknownCellKeys.length > 0) {
    throw new Error(`Cells to complete not in the plan: ${unknownCellKeys.join(', ')}`);
  }
  return selectedCells;
}

/**
 * Passation range of a run; the smoke test always runs passations 0 to 10.
 * @param {{ smokeTest: boolean, from: number, to: number }} params
 * @returns {{ from: number, to: number }}
 */
export function resolvePassationRange({ smokeTest, from, to }) {
  return smokeTest ? { from: SMOKE_TEST.from, to: SMOKE_TEST.to } : { from, to };
}

/**
 * Commit deployed on the Scalingo container (`CONTAINER_VERSION`, also read by `scalingo-detector.js`).
 * @param {Record<string, string|undefined>} environment
 * @returns {string|null}
 */
export function readDeployedCommit(environment) {
  return environment.CONTAINER_VERSION ?? null;
}

/**
 * A resumed run must be relaunched with the same plan, version, kind, range, cells and batch size:
 * with another batch size, the batches already deposited would not be recognised and would be simulated again.
 * A parameter missing from the manifest (run started before it was recorded) is not compared.
 * @param {object} manifest - manifest of the run to resume
 * @param {{ planHash: string, versionId: number, kind: string, from: number, to: number, numberOfCells: number, batchSize: number|null }} expected
 */
export function assertResumable(manifest, expected) {
  const actual = {
    planHash: manifest.planHash,
    versionId: manifest.versionId,
    kind: manifest.kind,
    from: manifest.parameters.from,
    to: manifest.parameters.to,
    numberOfCells: manifest.parameters.numberOfCells,
    batchSize: manifest.parameters.batchSize,
  };
  const mismatches = Object.keys(expected).filter(
    (field) => actual[field] !== undefined && actual[field] !== expected[field],
  );
  if (mismatches.length > 0) {
    const details = mismatches.map((field) => `${field}: ${actual[field]} in the run, ${expected[field]} now`);
    throw new Error(`Cannot resume run ${manifest.simulationId}, different parameters (${details.join('; ')})`);
  }
}

/**
 * Progress of a run, for the logs.
 * @param {{ depositedCount: number, missingCount: number, elapsedMilliseconds: number }} params
 * @returns {{ depositedCount: number, missingCount: number, percent: number, averageBatchSeconds: number, remainingSeconds: number }}
 */
export function describeProgress({ depositedCount, missingCount, elapsedMilliseconds }) {
  const averageBatchSeconds = elapsedMilliseconds / depositedCount / MILLISECONDS_PER_SECOND;
  return {
    depositedCount,
    missingCount,
    percent: Math.round((100 * depositedCount) / missingCount),
    averageBatchSeconds: Math.round(averageBatchSeconds * 10) / 10,
    remainingSeconds: Math.round(averageBatchSeconds * (missingCount - depositedCount)),
  };
}
