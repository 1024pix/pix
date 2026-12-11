import { buildAnalysisManifest, completeManifest } from '../shared/manifests.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { selectReusedBatchKeys } from '../simulate-capacity-estimation/reuse.js';

/**
 * Keys of the files of an analysis run on the bucket (section 4.5 of the code plan).
 * @param {string} analysisId
 */
export function buildAnalysisKeys(analysisId) {
  const prefix = `analyses/${analysisId}/`;
  return {
    prefix,
    manifest: `${prefix}manifest.json`,
    preliminaryChecks: `${prefix}controles-prealables.json`,
    cellsToComplete: `${prefix}cellules-a-completer.json`,
    // family 2: family 1 cells to complete so that the pairing stays complete
    referenceCellsToComplete: `${prefix}cellules-famille-1-a-completer.json`,
    results: `${prefix}resultats.json`,
    resultsPage: `${prefix}rapport.html`,
  };
}

/**
 * Manifests of the simulation runs to analyse; a missing run gives an explicit error.
 * @param {{ storage: object, simulationIds: string[] }} params
 * @returns {Promise<object[]>}
 */
export async function readSimulationManifests({ storage, simulationIds }) {
  return Promise.all(
    simulationIds.map((simulationId) =>
      storage.readJson({ key: buildRunKeys(simulationId).manifest }).catch((readError) => {
        throw new Error(`Simulation run ${simulationId} not found on the bucket`, { cause: readError });
      }),
    ),
  );
}

/**
 * Passations a run reuses from previous runs (`links.reusedPassations` of its manifest): the batch files of the
 * reused cells, restricted to the passation range of the run.
 * @param {{ storage: object, manifest: object }} params
 * @returns {AsyncGenerator<object>}
 */
export async function* readReusedPassations({ storage, manifest }) {
  const { from, to } = manifest.parameters;
  for (const { simulationId, cellKeys } of manifest.links.reusedPassations ?? []) {
    const depositedKeys = await storage.listKeys({ prefix: buildRunKeys(simulationId).passationsPrefix });
    for (const key of selectReusedBatchKeys({ depositedKeys, cellKeys, from, to }).toSorted()) {
      for await (const passationRecord of storage.readJsonLinesGzip({ key })) {
        if (passationRecord.passationIndex >= from && passationRecord.passationIndex < to) {
          yield passationRecord;
        }
      }
    }
  }
}

/**
 * Every passation of the given runs, read as a stream from the bucket, file after file,
 * then the passations they reuse from previous runs.
 * @param {{ storage: object, simulationIds: string[], manifests?: object[] }} params
 *   manifests: manifests of the given runs, to read their reused passations
 * @returns {AsyncGenerator<object>}
 */
export async function* readRunPassations({ storage, simulationIds, manifests = [] }) {
  for (const simulationId of simulationIds) {
    const keys = (await storage.listKeys({ prefix: buildRunKeys(simulationId).passationsPrefix })).toSorted();
    for (const key of keys) {
      yield* storage.readJsonLinesGzip({ key });
    }
  }
  for (const manifest of manifests) {
    yield* readReusedPassations({ storage, manifest });
  }
}

/**
 * Starts an analysis run: new UUID and in-progress manifest on the bucket.
 * @param {{ storage: object, now: () => string, generateId: () => string, stage: string, simulationIds: string[], referenceAnalysisId?: string|null, referenceSimulationIds?: string[], tuningAnalysisId?: string|null, campaignId?: string|null, thresholds: object }} params
 * @returns {Promise<object>} the in-progress manifest
 */
export async function startAnalysisRun({
  storage,
  now,
  generateId,
  stage,
  simulationIds,
  referenceAnalysisId = null,
  referenceSimulationIds = [],
  tuningAnalysisId = null,
  campaignId = null,
  thresholds,
}) {
  const manifest = buildAnalysisManifest({
    analysisId: generateId(),
    stage,
    simulationIds,
    referenceAnalysisId,
    referenceSimulationIds,
    tuningAnalysisId,
    campaignId,
    thresholds,
    startedAt: now(),
  });
  await storage.uploadJson({ key: buildAnalysisKeys(manifest.analysisId).manifest, value: manifest });
  return manifest;
}

/**
 * Ends an analysis run: completed or interrupted manifest on the bucket.
 * @param {{ storage: object, now: () => string, manifest: object, status: string, outputs?: object }} params
 * @returns {Promise<object>} the final manifest
 */
export async function completeAnalysisRun({ storage, now, manifest, status, outputs = {} }) {
  const finalManifest = completeManifest(manifest, { status, endedAt: now(), outputs });
  await storage.uploadJson({ key: buildAnalysisKeys(manifest.analysisId).manifest, value: finalManifest });
  return finalManifest;
}
