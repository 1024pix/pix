export const RUN_TYPES = Object.freeze({ SIMULATION: 'simulation', ANALYSIS: 'analysis' });

export const RUN_STATUSES = Object.freeze({
  IN_PROGRESS: 'en-cours',
  COMPLETED: 'terminee',
  INTERRUPTED: 'interrompue',
});

// family 3: `reglage` and `validation` series at the capacities around θ_seuil
export const SIMULATION_KINDS = Object.freeze([
  'essai',
  'temps-1',
  'temps-2',
  'complement-appariement',
  'reglage',
  'validation',
]);

// family 3: `reglage` chooses the configuration of R4, `validation` checks it on new passations
export const ANALYSIS_STAGES = Object.freeze(['intermediaire', 'finale', 'reglage', 'validation']);

function assertOneOf(value, allowedValues, fieldName) {
  if (!allowedValues.includes(value)) {
    throw new Error(`Invalid ${fieldName}: ${value} (expected one of ${allowedValues.join(', ')})`);
  }
}

/**
 * Manifest of a simulation run, written when the run starts.
 * @param {object} params
 * @param {string} params.simulationId - UUID of the run
 * @param {string} params.kind - one of SIMULATION_KINDS
 * @param {string} params.planName
 * @param {string} params.planHash - SHA-256 of the simulation plan
 * @param {string|null} [params.planKey] - key of the simulation plan on the bucket
 * @param {number} params.versionId
 * @param {string|null} [params.deployedCommit]
 * @param {number} params.from - first passation index
 * @param {number} params.to - passation index after the last one
 * @param {number} params.numberOfCells
 * @param {number|null} [params.batchSize] - passations per batch (null: one batch per cell)
 * @param {object|null} [params.versionConfiguration] - `challengesConfiguration` of the version, read by the analysis
 * @param {string|null} [params.fromAnalysisId] - intermediate analysis giving the cells to complete
 * @param {object|null} [params.capacityFromBank] - true capacities computed from the bank (see `resolveCapacityGrid`)
 * @param {object|null} [params.capacityFromEarlyStopThreshold] - family 3: θ_seuil and the capacities around it
 *   (see `resolveEarlyStopThresholdGrid`)
 * @param {string[]} [params.reusedSimulationIds] - previous runs given to lend their passations
 * @param {{ simulationId: string, cellKeys: string[] }[]} [params.reusedPassations] - cells whose passations
 *   (same range) are read from a previous run instead of being simulated again
 * @param {string|null} [params.campaignId] - campaign the run is a step of (`rapport/campagnes/`)
 * @param {string} params.startedAt - ISO date
 * @returns {object}
 */
export function buildSimulationManifest({
  simulationId,
  kind,
  planName,
  planHash,
  planKey = null,
  versionId,
  deployedCommit = null,
  from,
  to,
  numberOfCells,
  batchSize = null,
  versionConfiguration = null,
  fromAnalysisId = null,
  capacityFromBank = null,
  capacityFromEarlyStopThreshold = null,
  reusedSimulationIds = [],
  reusedPassations = [],
  campaignId = null,
  startedAt,
}) {
  assertOneOf(kind, SIMULATION_KINDS, 'simulation kind');
  return {
    type: RUN_TYPES.SIMULATION,
    simulationId,
    kind,
    status: RUN_STATUSES.IN_PROGRESS,
    startedAt,
    endedAt: null,
    resumedAt: [],
    planName,
    planHash,
    planKey,
    versionId,
    deployedCommit,
    versionConfiguration: versionConfiguration === null ? null : structuredClone(versionConfiguration),
    parameters: {
      from,
      to,
      numberOfCells,
      batchSize,
      capacityFromBank: capacityFromBank === null ? null : { ...capacityFromBank },
      capacityFromEarlyStopThreshold:
        capacityFromEarlyStopThreshold === null ? null : structuredClone(capacityFromEarlyStopThreshold),
    },
    links: {
      fromAnalysisId,
      reusedSimulationIds: [...reusedSimulationIds],
      reusedPassations: reusedPassations.map(({ simulationId, cellKeys }) => ({
        simulationId,
        cellKeys: [...cellKeys],
      })),
      campaignId,
    },
    outputs: { numberOfPassations: 0, files: [] },
  };
}

/**
 * Manifest of an analysis run, written when the run starts.
 * @param {object} params
 * @param {string} params.analysisId - UUID of the run
 * @param {string} params.stage - one of ANALYSIS_STAGES
 * @param {string[]} params.simulationIds - simulation runs read by the analysis
 * @param {string|null} [params.referenceAnalysisId] - final analysis of family 1 (family 2 only)
 * @param {string[]} [params.referenceSimulationIds] - family 1 complements simulated for the pairing (family 2 only)
 * @param {string|null} [params.tuningAnalysisId] - family 3 validation: analysis that retained the configuration
 * @param {string|null} [params.campaignId] - campaign the run is a step of (`rapport/campagnes/`)
 * @param {object} params.thresholds - copy of the thresholds used
 * @param {string} params.startedAt - ISO date
 * @returns {object}
 */
export function buildAnalysisManifest({
  analysisId,
  stage,
  simulationIds,
  referenceAnalysisId = null,
  referenceSimulationIds = [],
  tuningAnalysisId = null,
  campaignId = null,
  thresholds,
  startedAt,
}) {
  assertOneOf(stage, ANALYSIS_STAGES, 'analysis stage');
  return {
    type: RUN_TYPES.ANALYSIS,
    analysisId,
    stage,
    status: RUN_STATUSES.IN_PROGRESS,
    startedAt,
    endedAt: null,
    links: {
      simulationIds: [...simulationIds],
      referenceAnalysisId,
      referenceSimulationIds: [...referenceSimulationIds],
      tuningAnalysisId,
      campaignId,
    },
    thresholds: structuredClone(thresholds),
    outputs: { files: [], summary: null },
  };
}

/**
 * Manifest of a run that resumes after an interruption: same UUID, back in progress.
 * @param {object} manifest
 * @param {{ resumedAt: string }} params
 * @returns {object}
 */
export function markManifestResumed(manifest, { resumedAt }) {
  return {
    ...manifest,
    status: RUN_STATUSES.IN_PROGRESS,
    endedAt: null,
    resumedAt: [...(manifest.resumedAt ?? []), resumedAt],
  };
}

/**
 * Manifest at the end of a run.
 * @param {object} manifest
 * @param {object} params
 * @param {string} params.status - completed or interrupted
 * @param {string} params.endedAt - ISO date
 * @param {object} params.outputs - fields merged into the outputs (files, numberOfPassations, summary)
 * @returns {object}
 */
export function completeManifest(manifest, { status, endedAt, outputs = {} }) {
  assertOneOf(status, [RUN_STATUSES.COMPLETED, RUN_STATUSES.INTERRUPTED], 'final status');
  return { ...manifest, status, endedAt, outputs: { ...manifest.outputs, ...outputs } };
}

/**
 * @param {object} manifest
 * @returns {string} UUID of the run, whatever its type
 */
export function getRunId(manifest) {
  return manifest.type === RUN_TYPES.SIMULATION ? manifest.simulationId : manifest.analysisId;
}
