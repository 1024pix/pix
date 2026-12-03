import { createHash } from 'node:crypto';

import { buildSimulationManifest, completeManifest, markManifestResumed, RUN_STATUSES } from '../shared/manifests.js';
import { buildBatchKey, buildRunKeys, countPassations, findMissingBatches } from './passation-files.js';

/**
 * SHA-256 of the simulation plan, as written in the plan file.
 * @param {string} planText
 * @returns {string} hexadecimal digest
 */
export function computePlanHash(planText) {
  return createHash('sha256').update(planText, 'utf8').digest('hex');
}

function toBatchKey(simulationId, batch) {
  return buildBatchKey({ simulationId, cellKey: batch.cellKey, from: batch.from, to: batch.to });
}

/**
 * Starts a run: new UUID, then plan, bank and in-progress manifest on the bucket.
 * @param {object} params
 * @param {object} params.storage - simulation bucket client
 * @param {() => string} params.now - current ISO date
 * @param {() => string} params.generateId - new UUID
 * @param {object} params.manifestFields - fields of `buildSimulationManifest`, except `simulationId` and `startedAt`
 * @param {object} params.plan - simulation plan, copied as `plan.json`
 * @param {object[]} params.bankEntries - calibrated challenges, copied as `banque.json`
 * @param {object} [params.bankSummary] - challenges by competence and difficulty band, copied as `banque-resume.json`
 * @returns {Promise<object>} the in-progress manifest
 */
export async function startSimulationRun({ storage, now, generateId, manifestFields, plan, bankEntries, bankSummary }) {
  const simulationId = generateId();
  const runKeys = buildRunKeys(simulationId);
  const manifest = buildSimulationManifest({ ...manifestFields, simulationId, startedAt: now() });
  await storage.uploadJson({ key: runKeys.plan, value: plan });
  await storage.uploadJson({ key: runKeys.bank, value: bankEntries });
  if (bankSummary) {
    await storage.uploadJson({ key: runKeys.bankSummary, value: bankSummary });
  }
  await storage.uploadJson({ key: runKeys.manifest, value: manifest });
  return manifest;
}

/**
 * Resumes an interrupted run under its own UUID: the manifest goes back in progress.
 * @param {{ storage: object, now: () => string, simulationId: string }} params
 * @returns {Promise<object>} the resumed manifest
 */
export async function resumeSimulationRun({ storage, now, simulationId }) {
  const runKeys = buildRunKeys(simulationId);
  const manifest = await storage.readJson({ key: runKeys.manifest });
  if (manifest.status === RUN_STATUSES.COMPLETED) {
    throw new Error(`Simulation run ${simulationId} is already completed: nothing to resume`);
  }
  const resumedManifest = markManifestResumed(manifest, { resumedAt: now() });
  await storage.uploadJson({ key: runKeys.manifest, value: resumedManifest });
  return resumedManifest;
}

async function writeFinalManifest({ storage, now, manifest, batches, status }) {
  const runKeys = buildRunKeys(manifest.simulationId);
  const depositedKeys = (await storage.listKeys({ prefix: runKeys.passationsPrefix })).toSorted();
  const depositedKeySet = new Set(depositedKeys);
  const depositedBatches = batches.filter((batch) => depositedKeySet.has(toBatchKey(manifest.simulationId, batch)));
  const finalManifest = completeManifest(manifest, {
    status,
    endedAt: now(),
    outputs: { numberOfPassations: countPassations(depositedBatches), files: depositedKeys },
  });
  await storage.uploadJson({ key: runKeys.manifest, value: finalManifest });
  return finalManifest;
}

/**
 * Deposits every batch not on the bucket yet, then writes the final manifest:
 * completed, or interrupted when a batch fails (the error is then rethrown).
 * Outputs are recomputed from the bucket, so they stay right after a resumption.
 * @param {object} params
 * @param {object} params.storage - simulation bucket client
 * @param {() => string} params.now - current ISO date
 * @param {object} params.manifest - in-progress manifest of the run
 * @param {object[]} params.batches - every batch of the run (see `planBatches`)
 * @param {(batch: object) => AsyncIterable<object>} params.generateBatchRecords - passation records of a batch
 * @param {(progress: { batch: object, depositedCount: number, missingCount: number }) => void} [params.onBatchDeposited]
 * @returns {Promise<object>} the completed manifest
 */
export async function runBatches({ storage, now, manifest, batches, generateBatchRecords, onBatchDeposited }) {
  const { simulationId } = manifest;
  const depositedKeys = await storage.listKeys({ prefix: buildRunKeys(simulationId).passationsPrefix });
  const missingBatches = findMissingBatches({ simulationId, batches, depositedKeys });

  try {
    for (const [batchIndex, batch] of missingBatches.entries()) {
      await storage.uploadJsonLinesGzip({ key: toBatchKey(simulationId, batch), records: generateBatchRecords(batch) });
      onBatchDeposited?.({ batch, depositedCount: batchIndex + 1, missingCount: missingBatches.length });
    }
  } catch (batchError) {
    try {
      await writeFinalManifest({ storage, now, manifest, batches, status: RUN_STATUSES.INTERRUPTED });
    } catch (manifestError) {
      throw new AggregateError([batchError, manifestError], 'Simulation run failed, and its manifest was not updated', {
        cause: manifestError,
      });
    }
    throw batchError;
  }

  return writeFinalManifest({ storage, now, manifest, batches, status: RUN_STATUSES.COMPLETED });
}
