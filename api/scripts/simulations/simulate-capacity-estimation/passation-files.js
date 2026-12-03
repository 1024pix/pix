import { buildCellKey } from './cells.js';

const SIMULATIONS_PREFIX = 'simulations';

/**
 * Keys of the files of a simulation run on the bucket (section 4.5 of the code plan).
 * @param {string} simulationId
 * @returns {{ prefix: string, manifest: string, plan: string, bank: string, bankSummary: string, passationsPrefix: string }}
 */
export function buildRunKeys(simulationId) {
  const prefix = `${SIMULATIONS_PREFIX}/${simulationId}/`;
  return {
    prefix,
    manifest: `${prefix}manifest.json`,
    plan: `${prefix}plan.json`,
    bank: `${prefix}banque.json`,
    bankSummary: `${prefix}banque-resume.json`,
    passationsPrefix: `${prefix}passations/`,
  };
}

/**
 * Key of the passations of one batch: one gzip JSON lines file per cell and per batch.
 * @param {{ simulationId: string, cellKey: string, from: number, to: number }} params
 * @returns {string}
 */
export function buildBatchKey({ simulationId, cellKey, from, to }) {
  return `${buildRunKeys(simulationId).passationsPrefix}${cellKey}_passations-${from}-${to}.jsonl.gz`;
}

function assertBatchParameters({ from, to, batchSize }) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from) {
    throw new Error(`Invalid passation range: from=${from}, to=${to} (expected integers, 0 <= from < to)`);
  }
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error(`Invalid batch size: ${batchSize} (expected a positive integer)`);
  }
}

function splitRange({ from, to, batchSize }) {
  const numberOfBatches = Math.ceil((to - from) / batchSize);
  return Array.from({ length: numberOfBatches }, (_, batchIndex) => {
    const batchFrom = from + batchIndex * batchSize;
    return { from: batchFrom, to: Math.min(batchFrom + batchSize, to) };
  });
}

/**
 * Batches of a run: each cell, passations `from` (included) to `to` (excluded), cut into batches.
 * By default, one batch per cell; a smaller batch size loses less work when a run is interrupted.
 * @param {{ cells: object[], from: number, to: number, batchSize?: number }} params
 * @returns {{ cell: object, cellKey: string, from: number, to: number }[]}
 */
export function planBatches({ cells, from, to, batchSize = to - from }) {
  assertBatchParameters({ from, to, batchSize });
  const ranges = splitRange({ from, to, batchSize });
  return cells.flatMap((cell) => {
    const cellKey = buildCellKey(cell);
    return ranges.map((range) => ({ cell: { ...cell }, cellKey, ...range }));
  });
}

/**
 * Batches whose file is not on the bucket yet (resumption).
 * @param {{ simulationId: string, batches: object[], depositedKeys: string[] }} params
 * @returns {object[]}
 */
export function findMissingBatches({ simulationId, batches, depositedKeys }) {
  const depositedKeySet = new Set(depositedKeys);
  return batches.filter(
    (batch) =>
      !depositedKeySet.has(buildBatchKey({ simulationId, cellKey: batch.cellKey, from: batch.from, to: batch.to })),
  );
}

/**
 * @param {{ from: number, to: number }[]} batches
 * @returns {number} number of passations
 */
export function countPassations(batches) {
  return batches.reduce((total, batch) => total + (batch.to - batch.from), 0);
}
