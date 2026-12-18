import { computeEarlyStopThreshold } from '../simulate-capacity-estimation/early-stop-threshold.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { buildAnalysisKeys, readRunPassations, readSimulationManifests } from './analysis-run.js';
import { expandEarlyStopGrid, toEarlyStopFeatures, toSettingKey, toSettingOfCell } from './early-stop-statistics.js';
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
 * Configurations checked by the validation stage: for each start, the one retained by the tuning analysis, nothing else
 * (a start without a retained configuration is not validated).
 * @param {{ configurations: object[], tuningResults: { analysisId: string, settings: { setting: object, retainedConfigurationKey: string|null }[] } }} params
 * @returns {{ configurations: object[], retainedKeyBySettingKey: Map<string, string> }} the retained configurations,
 *   each once, in the order of the grid, and the one of each setting
 */
export function selectRetainedConfigurations({ configurations, tuningResults }) {
  const retainedKeyBySettingKey = new Map(
    (tuningResults.settings ?? [])
      .filter(({ retainedConfigurationKey }) =>
        configurations.some(({ configurationKey }) => configurationKey === retainedConfigurationKey),
      )
      .map(({ setting, retainedConfigurationKey }) => [toSettingKey(setting), retainedConfigurationKey]),
  );
  if (retainedKeyBySettingKey.size === 0) {
    throw new Error(
      `Tuning analysis ${tuningResults.analysisId} retained no configuration of this plan: nothing to validate`,
    );
  }
  const retainedKeys = new Set(retainedKeyBySettingKey.values());
  return {
    configurations: configurations.filter(({ configurationKey }) => retainedKeys.has(configurationKey)),
    retainedKeyBySettingKey,
  };
}

/**
 * Settings found in a series, in increasing order of start then `variationPercent`.
 * @param {Map<string, { setting: object }>} seriesBySettingKey
 * @returns {{ settingKey: string, setting: object }[]}
 */
export function listSeriesSettings(seriesBySettingKey) {
  return [...seriesBySettingKey.entries()]
    .map(([settingKey, { setting }]) => ({ settingKey, setting }))
    .toSorted(
      (first, second) =>
        first.setting.initialCapacity - second.setting.initialCapacity ||
        first.setting.variationPercent - second.setting.variationPercent,
    );
}

// effect layer: the passations are read as a stream and only their early stop features are kept, by setting
// (start, variationPercent) then by capacity
async function collectFeaturesBySetting({ storage, simulationIds, manifests, context, logger }) {
  const bySettingKey = new Map();
  let numberOfPassations = 0;
  for await (const passationRecord of readRunPassations({ storage, simulationIds, manifests })) {
    const features = toEarlyStopFeatures(passationRecord, context);
    if (!bySettingKey.has(features.settingKey)) {
      bySettingKey.set(features.settingKey, {
        setting: toSettingOfCell(passationRecord.cell),
        featuresByCapacity: new Map(),
      });
    }
    const { featuresByCapacity } = bySettingKey.get(features.settingKey);
    if (!featuresByCapacity.has(features.capacity)) {
      featuresByCapacity.set(features.capacity, []);
    }
    featuresByCapacity.get(features.capacity).push(features);
    numberOfPassations++;
    if (numberOfPassations % PROGRESS_EVERY_PASSATIONS === 0) {
      logger.info(`${numberOfPassations} passations lues`);
    }
  }
  return { bySettingKey, numberOfPassations };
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
 * Analysis of family 3 (family 3 analysis plan): R4 applied afterwards to every passation, separately for each start,
 * with the 48 configurations (tuning) or the one retained for the start (validation). Reads the bucket only; gives the
 * files to deposit.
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
  const { configurations, retainedKeyBySettingKey } =
    stage === TUNING_STAGE
      ? { configurations: allConfigurations, retainedKeyBySettingKey: null }
      : selectRetainedConfigurations({ configurations: allConfigurations, tuningResults });
  const context = {
    configurations,
    capacityThreshold: earlyStopThreshold.thetaThreshold,
    maximumLength: runConfiguration.maximumAssessmentLength,
  };

  const series = await collectFeaturesBySetting({
    storage,
    simulationIds,
    manifests: simulationManifests,
    context,
    logger,
  });
  logger.info(
    `Série lue : ${series.numberOfPassations} passations autour de θ_seuil = ${earlyStopThreshold.thetaThreshold}`,
  );

  let base = { bySettingKey: new Map(), numberOfPassations: 0 };
  if (stage === TUNING_STAGE) {
    const referenceRuns = await readReferenceRuns({
      storage,
      referenceAnalysisId: plan.referenceAnalysisId,
      referenceSimulationIds: [],
    });
    assertReferenceOnSameVersion(runs, referenceRuns.manifests);
    base = await collectFeaturesBySetting({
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
    judgedSettings: listSeriesSettings(series.bySettingKey).map(({ settingKey, setting }) => {
      const seriesFeaturesByCapacity = series.bySettingKey.get(settingKey).featuresByCapacity;
      const judgedConfigurations = judgeConfigurations({
        configurations,
        seriesFeaturesByCapacity,
        curveFeaturesByCapacity: mergeByCapacity(
          base.bySettingKey.get(settingKey)?.featuresByCapacity ?? new Map(),
          seriesFeaturesByCapacity,
        ),
        capacities: earlyStopThreshold.capacities,
        maximumLength: runConfiguration.maximumAssessmentLength,
        thresholds: EARLY_STOP_THRESHOLDS,
      });
      return {
        setting,
        judgedConfigurations:
          retainedKeyBySettingKey === null
            ? judgedConfigurations
            : judgedConfigurations.filter(
                ({ configurationKey }) => configurationKey === retainedKeyBySettingKey.get(settingKey),
              ),
      };
    }),
    thresholds: EARLY_STOP_THRESHOLDS,
    generatedAt: now(),
  });
}
