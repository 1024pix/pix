import { buildAnalysisManifest, completeManifest } from '../shared/manifests.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';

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
 * Every passation of the given runs, read as a stream from the bucket, file after file.
 * @param {{ storage: object, simulationIds: string[] }} params
 * @returns {AsyncGenerator<object>}
 */
export async function* readRunPassations({ storage, simulationIds }) {
  for (const simulationId of simulationIds) {
    const keys = (await storage.listKeys({ prefix: buildRunKeys(simulationId).passationsPrefix })).toSorted();
    for (const key of keys) {
      yield* storage.readJsonLinesGzip({ key });
    }
  }
}

/**
 * Starts an analysis run: new UUID and in-progress manifest on the bucket.
 * @param {{ storage: object, now: () => string, generateId: () => string, stage: string, simulationIds: string[], referenceAnalysisId?: string|null, thresholds: object }} params
 * @returns {Promise<object>} the in-progress manifest
 */
export async function startAnalysisRun({
  storage,
  now,
  generateId,
  stage,
  simulationIds,
  referenceAnalysisId = null,
  thresholds,
}) {
  const manifest = buildAnalysisManifest({
    analysisId: generateId(),
    stage,
    simulationIds,
    referenceAnalysisId,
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
