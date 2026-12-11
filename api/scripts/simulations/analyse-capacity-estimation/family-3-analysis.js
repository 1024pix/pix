import { computeEarlyStopThreshold } from '../simulate-capacity-estimation/early-stop-threshold.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { buildAnalysisKeys, readRunPassations, readSimulationManifests } from './analysis-run.js';
import { expandEarlyStopGrid, toEarlyStopFeatures } from './early-stop-statistics.js';
import { assertReferenceOnSameVersion } from './family-2-analysis.js';
import {
  buildFamily3StageOutputs,
  checkDisjointSeries,
  checkEarlyStopThreshold,
  judgeConfigurations,
} from './family-3-outputs.js';
import { buildRunConfiguration } from './features.js';
import { readReferenceRuns } from './reference-passations.js';
import { buildSimulationConfiguration } from './simulation-configuration.js';
import { EARLY_STOP_THRESHOLDS } from './thresholds.js';

const TUNING_STAGE = 'reglage';
const PROGRESS_EVERY_PASSATIONS = 10_000;

/**
 * θ_seuil and the capacities around it, recorded by every run of the series (same plan, same bank).
 * @param {object[]} simulationManifests
 * @returns {object} `capacityFromEarlyStopThreshold` of the runs
 */
export function findRecordedEarlyStopThreshold(simulationManifests) {
  const recordedThresholds = simulationManifests.map((manifest) => manifest.parameters.capacityFromEarlyStopThreshold);
  if (recordedThresholds.some((recorded) => !recorded)) {
    throw new Error('Family 3 runs must be simulated around θ_seuil (grid.capacity.aroundEarlyStopThreshold)');
  }
  if (new Set(recordedThresholds.map((recorded) => recorded.thetaThreshold)).size > 1) {
    throw new Error('The runs of the series record different θ_seuil');
  }
  return recordedThresholds[0];
}

/**
 * Configuration checked by the validation stage: the one retained by the tuning analysis, nothing else.
 * @param {{ configurations: object[], tuningResults: { analysisId: string, retainedConfigurationKey: string|null } }} params
 * @returns {object[]} the retained configuration alone
 */
export function selectRetainedConfiguration({ configurations, tuningResults }) {
  const retained = configurations.find(
    ({ configurationKey }) => configurationKey === tuningResults.retainedConfigurationKey,
  );
  if (!retained) {
    throw new Error(
      `Tuning analysis ${tuningResults.analysisId} retained no configuration of this plan: nothing to validate`,
    );
  }
  return [retained];
}

// effect layer: the passations are read as a stream and only their early stop features are kept, by capacity
async function collectFeaturesByCapacity({ storage, simulationIds, manifests, context, logger }) {
  const featuresByCapacity = new Map();
  let numberOfPassations = 0;
  for await (const passationRecord of readRunPassations({ storage, simulationIds, manifests })) {
    const features = toEarlyStopFeatures(passationRecord, context);
    if (!featuresByCapacity.has(features.capacity)) {
      featuresByCapacity.set(features.capacity, []);
    }
    featuresByCapacity.get(features.capacity).push(features);
    numberOfPassations++;
    if (numberOfPassations % PROGRESS_EVERY_PASSATIONS === 0) {
      logger.info(`${numberOfPassations} passations lues`);
    }
  }
  return { featuresByCapacity, numberOfPassations };
}

function mergeByCapacity(firstByCapacity, secondByCapacity) {
  return new Map(
    [...new Set([...firstByCapacity.keys(), ...secondByCapacity.keys()])].map((capacity) => [
      capacity,
      [...(firstByCapacity.get(capacity) ?? []), ...(secondByCapacity.get(capacity) ?? [])],
    ]),
  );
}

async function readTuningResults(storage, tuningAnalysisId) {
  if (!tuningAnalysisId) {
    throw new Error('The validation stage needs --tuningAnalysisId (analysis of the tuning series)');
  }
  return storage.readJson({ key: buildAnalysisKeys(tuningAnalysisId).results }).catch((readError) => {
    throw new Error(`Tuning analysis ${tuningAnalysisId} not found on the bucket`, { cause: readError });
  });
}

async function readTuningRanges(storage, tuningResults) {
  const tuningManifests = await readSimulationManifests({ storage, simulationIds: tuningResults.simulationIds });
  return tuningManifests.map(({ parameters }) => ({ from: parameters.from, to: parameters.to }));
}

/**
 * Analysis of family 3 (family 3 analysis plan): R4 applied afterwards to every passation, with the 48 configurations
 * (tuning) or the retained one (validation). Reads the bucket only; gives the files to deposit.
 * @param {object} params
 * @param {object} params.storage
 * @param {() => string} params.now
 * @param {string} params.stage - `reglage` or `validation`
 * @param {object} params.manifest - manifest of the analysis run
 * @param {object} params.runs - see `assertConsistentRuns`
 * @param {string[]} params.simulationIds - runs of the series around θ_seuil
 * @param {object[]} params.simulationManifests
 * @param {object} params.plan - family 3 plan, with `earlyStop` and `referenceAnalysisId` (final analysis of family 2)
 * @param {string|null} [params.tuningAnalysisId] - validation: analysis of the tuning series
 * @param {object} params.logger
 * @returns {Promise<{ files: object[], pages: object[], summary: object }>}
 */
export async function analyseFamily3Passations({
  storage,
  now,
  stage,
  manifest,
  runs,
  simulationIds,
  simulationManifests,
  plan,
  tuningAnalysisId = null,
  logger,
}) {
  const earlyStopThreshold = findRecordedEarlyStopThreshold(simulationManifests);
  const bankEntries = await storage.readJson({ key: buildRunKeys(simulationIds[0]).bank });
  const recomputedThreshold = computeEarlyStopThreshold({
    challenges: bankEntries,
    easiestShare: earlyStopThreshold.easiestShare,
    successRate: earlyStopThreshold.successRate,
  });
  const runConfiguration = buildRunConfiguration({
    versionConfiguration: simulationManifests[0].versionConfiguration ?? null,
    planOverrides: plan.challengesConfiguration,
  });
  const allConfigurations = expandEarlyStopGrid(plan.earlyStop.grid);
  const tuningResults = stage === TUNING_STAGE ? null : await readTuningResults(storage, tuningAnalysisId);
  const configurations =
    stage === TUNING_STAGE
      ? allConfigurations
      : selectRetainedConfiguration({ configurations: allConfigurations, tuningResults });
  const context = {
    configurations,
    capacityThreshold: earlyStopThreshold.thetaThreshold,
    maximumLength: runConfiguration.maximumAssessmentLength,
  };

  const series = await collectFeaturesByCapacity({
    storage,
    simulationIds,
    manifests: simulationManifests,
    context,
    logger,
  });
  logger.info(
    `Série lue : ${series.numberOfPassations} passations autour de θ_seuil = ${earlyStopThreshold.thetaThreshold}`,
  );

  let base = { featuresByCapacity: new Map(), numberOfPassations: 0 };
  if (stage === TUNING_STAGE) {
    const referenceRuns = await readReferenceRuns({
      storage,
      referenceAnalysisId: plan.referenceAnalysisId,
      referenceSimulationIds: [],
    });
    assertReferenceOnSameVersion(runs, referenceRuns.manifests);
    base = await collectFeaturesByCapacity({
      storage,
      simulationIds: referenceRuns.simulationIds,
      manifests: referenceRuns.manifests,
      context,
      logger,
    });
    logger.info(
      `Famille 2 lue : ${base.numberOfPassations} passations (lancements ${referenceRuns.simulationIds.join(', ')})`,
    );
  }

  const preliminaryChecks = {
    numberOfSeriesPassations: series.numberOfPassations,
    numberOfBasePassations: base.numberOfPassations,
    earlyStopThreshold: checkEarlyStopThreshold({ recorded: earlyStopThreshold, recomputed: recomputedThreshold }),
    disjointSeries:
      stage === TUNING_STAGE
        ? null
        : checkDisjointSeries({
            tuningRanges: await readTuningRanges(storage, tuningResults),
            validationRanges: simulationManifests.map(({ parameters }) => ({
              from: parameters.from,
              to: parameters.to,
            })),
          }),
  };
  return buildFamily3StageOutputs({
    stage,
    manifest,
    runs,
    earlyStopThreshold,
    configuration: buildSimulationConfiguration({ plan, runConfiguration }),
    preliminaryChecks,
    judgedConfigurations: judgeConfigurations({
      configurations,
      seriesFeaturesByCapacity: series.featuresByCapacity,
      curveFeaturesByCapacity: mergeByCapacity(base.featuresByCapacity, series.featuresByCapacity),
      capacities: earlyStopThreshold.capacities,
      maximumLength: runConfiguration.maximumAssessmentLength,
      thresholds: EARLY_STOP_THRESHOLDS,
    }),
    thresholds: EARLY_STOP_THRESHOLDS,
    generatedAt: now(),
  });
}
