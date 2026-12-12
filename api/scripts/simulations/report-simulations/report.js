import { getRunId, RUN_STATUSES, RUN_TYPES } from '../shared/manifests.js';

const DEFAULT_STALE_AFTER_HOURS = 24;
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

export const INCONSISTENCY_KINDS = Object.freeze({
  STALE_RUN: 'lancement-bloque',
  MISSING_RUN: 'lancement-absent',
  MIXED_PLANS: 'plans-differents',
  MIXED_VERSIONS: 'versions-differentes',
});

function byMostRecentStart(firstRun, secondRun) {
  return secondRun.startedAt.localeCompare(firstRun.startedAt);
}

function unique(values) {
  return [...new Set(values)];
}

function toSimulationRow(manifest, simulationManifests, analysisManifests) {
  return {
    id: manifest.simulationId,
    type: RUN_TYPES.SIMULATION,
    kind: manifest.kind,
    status: manifest.status,
    startedAt: manifest.startedAt,
    resumedAt: [...(manifest.resumedAt ?? [])],
    endedAt: manifest.endedAt,
    planName: manifest.planName,
    planHash: manifest.planHash,
    planKey: manifest.planKey ?? null,
    versionId: manifest.versionId,
    numberOfPassations: manifest.outputs.numberOfPassations,
    links: {
      fromAnalysisId: manifest.links.fromAnalysisId,
      reusedSimulationIds: [...(manifest.links.reusedSimulationIds ?? [])],
      reusedBySimulationIds: simulationManifests
        .filter((simulation) => (simulation.links.reusedSimulationIds ?? []).includes(manifest.simulationId))
        .map(getRunId),
      readByAnalysisIds: analysisManifests
        .filter((analysis) => analysis.links.simulationIds.includes(manifest.simulationId))
        .map(getRunId),
    },
  };
}

function toAnalysisRow(manifest, simulationManifests, analysisManifests) {
  const readSimulations = simulationManifests.filter((simulation) =>
    manifest.links.simulationIds.includes(simulation.simulationId),
  );
  return {
    id: manifest.analysisId,
    type: RUN_TYPES.ANALYSIS,
    kind: manifest.stage,
    status: manifest.status,
    startedAt: manifest.startedAt,
    endedAt: manifest.endedAt,
    planNames: unique(readSimulations.map((simulation) => simulation.planName)),
    planHashes: unique(readSimulations.map((simulation) => simulation.planHash)),
    planKeys: unique(readSimulations.map((simulation) => simulation.planKey).filter((planKey) => planKey)),
    versionIds: unique(readSimulations.map((simulation) => simulation.versionId)),
    summary: manifest.outputs.summary,
    links: {
      simulationIds: [...manifest.links.simulationIds],
      referenceAnalysisId: manifest.links.referenceAnalysisId,
      triggeredSimulationIds: simulationManifests
        .filter((simulation) => simulation.links.fromAnalysisId === manifest.analysisId)
        .map(getRunId),
      referencedByAnalysisIds: analysisManifests
        .filter((analysis) => analysis.links.referenceAnalysisId === manifest.analysisId)
        .map(getRunId),
    },
  };
}

/**
 * Index of every run, with the links between UUIDs in both directions.
 * @param {object[]} manifests - simulation and analysis manifests
 * @returns {{ simulations: object[], analyses: object[] }} rows, most recent first
 */
export function buildReportIndex(manifests) {
  const simulationManifests = manifests.filter((manifest) => manifest.type === RUN_TYPES.SIMULATION);
  const analysisManifests = manifests.filter((manifest) => manifest.type === RUN_TYPES.ANALYSIS);
  return {
    simulations: simulationManifests
      .map((manifest) => toSimulationRow(manifest, simulationManifests, analysisManifests))
      .toSorted(byMostRecentStart),
    analyses: analysisManifests
      .map((manifest) => toAnalysisRow(manifest, simulationManifests, analysisManifests))
      .toSorted(byMostRecentStart),
  };
}

// a resumed run is measured from its last resumption, not from its first start
function lastStartOf(run) {
  return run.resumedAt?.at(-1) ?? run.startedAt;
}

function isStale(run, now, staleAfterHours) {
  const elapsedMilliseconds = new Date(now).getTime() - new Date(lastStartOf(run)).getTime();
  return run.status === RUN_STATUSES.IN_PROGRESS && elapsedMilliseconds > staleAfterHours * MILLISECONDS_PER_HOUR;
}

function findStaleRuns(runs, now, staleAfterHours) {
  return runs
    .filter((run) => isStale(run, now, staleAfterHours))
    .map((run) => ({
      kind: INCONSISTENCY_KINDS.STALE_RUN,
      runId: run.id,
      message: `Lancement en cours depuis plus de ${staleAfterHours} h (démarré ou repris le ${lastStartOf(run)}) : probablement interrompu`,
    }));
}

function findMissingRuns(reportIndex) {
  const simulationIds = new Set(reportIndex.simulations.map((simulation) => simulation.id));
  const analysisIds = new Set(reportIndex.analyses.map((analysis) => analysis.id));

  const missingReadSimulations = reportIndex.analyses.flatMap((analysis) =>
    analysis.links.simulationIds
      .filter((simulationId) => !simulationIds.has(simulationId))
      .map((simulationId) => ({ runId: analysis.id, missingId: simulationId, role: 'lancement de simulation lu' })),
  );
  const missingReferenceAnalyses = reportIndex.analyses
    .filter(({ links }) => links.referenceAnalysisId !== null && !analysisIds.has(links.referenceAnalysisId))
    .map((analysis) => ({
      runId: analysis.id,
      missingId: analysis.links.referenceAnalysisId,
      role: 'analyse de référence',
    }));
  const missingTriggeringAnalyses = reportIndex.simulations
    .filter(({ links }) => links.fromAnalysisId !== null && !analysisIds.has(links.fromAnalysisId))
    .map((simulation) => ({
      runId: simulation.id,
      missingId: simulation.links.fromAnalysisId,
      role: 'analyse intermédiaire de départ',
    }));

  const missingReusedSimulations = reportIndex.simulations.flatMap((simulation) =>
    simulation.links.reusedSimulationIds
      .filter((simulationId) => !simulationIds.has(simulationId))
      .map((simulationId) => ({ runId: simulation.id, missingId: simulationId, role: 'lancement réutilisé' })),
  );

  return [
    ...missingReadSimulations,
    ...missingReferenceAnalyses,
    ...missingTriggeringAnalyses,
    ...missingReusedSimulations,
  ].map(
    ({ runId, missingId, role }) => ({
      kind: INCONSISTENCY_KINDS.MISSING_RUN,
      runId,
      message: `Cite un lancement absent (${role}) : ${missingId}`,
    }),
  );
}

function findMixedReads(reportIndex) {
  const mixedPlans = reportIndex.analyses
    .filter((analysis) => analysis.planHashes.length > 1)
    .map((analysis) => ({
      kind: INCONSISTENCY_KINDS.MIXED_PLANS,
      runId: analysis.id,
      message: `Lit des lancements de plans différents : ${analysis.planNames.join(', ')}`,
    }));
  const mixedVersions = reportIndex.analyses
    .filter((analysis) => analysis.versionIds.length > 1)
    .map((analysis) => ({
      kind: INCONSISTENCY_KINDS.MIXED_VERSIONS,
      runId: analysis.id,
      message: `Lit des lancements de versions différentes : ${analysis.versionIds.join(', ')}`,
    }));
  return [...mixedPlans, ...mixedVersions];
}

/**
 * Inconsistencies of the index: stale runs, missing cited runs, mixed plans or versions.
 * @param {{ simulations: object[], analyses: object[] }} reportIndex
 * @param {string|Date} now
 * @param {{ staleAfterHours?: number }} [options]
 * @returns {{ kind: string, runId: string, message: string }[]}
 */
export function findInconsistencies(reportIndex, now, { staleAfterHours = DEFAULT_STALE_AFTER_HOURS } = {}) {
  return [
    ...findStaleRuns([...reportIndex.simulations, ...reportIndex.analyses], now, staleAfterHours),
    ...findMissingRuns(reportIndex),
    ...findMixedReads(reportIndex),
  ];
}

/**
 * Content of `rapport/index.json`.
 * @param {object[]} manifests
 * @param {string} generatedAt - ISO date
 * @returns {{ generatedAt: string, simulations: object[], analyses: object[], inconsistencies: object[] }}
 */
export function buildReport(manifests, generatedAt) {
  const reportIndex = buildReportIndex(manifests);
  return { generatedAt, ...reportIndex, inconsistencies: findInconsistencies(reportIndex, generatedAt) };
}
