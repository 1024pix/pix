import { recordStepInCampaignSafely } from '../shared/campaign-store.js';
import { toAnalysisStep } from '../shared/campaigns.js';
import { RUN_STATUSES } from '../shared/manifests.js';
import { isFamily2Plan, isFamily3Plan } from '../simulate-capacity-estimation/configuration.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { assertConsistentRuns, assertNoDuplicatePassations, parseSimulationIds } from './analysis-inputs.js';
import { completeAnalysisRun, readRunPassations, readSimulationManifests, startAnalysisRun } from './analysis-run.js';
import { summarizeCells } from './cell-statistics.js';
import { computeDepartureEffects } from './departure-effect.js';
import { createChallengeExposureCollector, summarizeExposure } from './exposure.js';
import { analyseFamily2Passations } from './family-2-analysis.js';
import { analyseFamily3Passations } from './family-3-analysis.js';
import { buildRunConfiguration, toPassationFeatures } from './features.js';
import { summarizePreliminaryChecks } from './preliminary-checks.js';
import { buildSimulationConfiguration } from './simulation-configuration.js';
import { ANALYSIS_STAGE, buildStageOutputs } from './stage-outputs.js';
import { CURRENT_SETTING, EARLY_STOP_THRESHOLDS, FAMILY_2_THRESHOLDS, THRESHOLDS } from './thresholds.js';

const PROGRESS_EVERY_PASSATIONS = 10_000;

async function summarizePassations({ storage, simulationIds, simulationManifests, runConfiguration, logger }) {
  const passationFeatures = [];
  const challengeExposure = createChallengeExposureCollector();
  for await (const passationRecord of readRunPassations({
    storage,
    simulationIds,
    manifests: simulationManifests,
  })) {
    passationFeatures.push(toPassationFeatures(passationRecord, { runConfiguration }));
    challengeExposure.add(passationRecord);
    if (passationFeatures.length % PROGRESS_EVERY_PASSATIONS === 0) {
      logger.info(`${passationFeatures.length} passations lues`);
    }
  }
  return { passationFeatures, challengeExposure };
}

async function depositOutputs({ storage, files, pages }) {
  for (const { key, value } of files) {
    await storage.uploadJson({ key, value });
  }
  for (const { key, html } of pages) {
    await storage.uploadHtml({ key, html });
  }
  return [...files, ...pages].map(({ key }) => key);
}

async function analysePassations({
  storage,
  now,
  stage,
  manifest,
  runs,
  simulationIds,
  simulationManifests,
  plan,
  loadCompetenceIndexes,
  logger,
}) {
  const runConfiguration = buildRunConfiguration({
    versionConfiguration: simulationManifests[0].versionConfiguration ?? null,
    planOverrides: plan.challengesConfiguration,
  });
  const { passationFeatures, challengeExposure } = await summarizePassations({
    storage,
    simulationIds,
    simulationManifests,
    runConfiguration,
    logger,
  });
  assertNoDuplicatePassations(passationFeatures);
  return buildStageOutputs({
    stage,
    manifest,
    runs,
    preliminaryChecks: summarizePreliminaryChecks(passationFeatures),
    cellStatistics: summarizeCells(passationFeatures, { runConfiguration, thresholds: THRESHOLDS }),
    thresholds: THRESHOLDS,
    currentSetting: CURRENT_SETTING,
    generatedAt: now(),
    departureEffects: stage === ANALYSIS_STAGE.FINAL ? computeDepartureEffects(passationFeatures, THRESHOLDS) : [],
    configuration: buildSimulationConfiguration({ plan, runConfiguration }),
    exposure: summarizeExposure({
      passationFeatures,
      distinctChallengesByCell: challengeExposure.countByCell(),
      distinctChallengesBySetting: challengeExposure.countBySetting(),
      indexByCompetenceId:
        stage === ANALYSIS_STAGE.FINAL
          ? await loadCompetenceIndexes({ passationFeatures, locale: plan.locale, logger })
          : new Map(),
    }),
  });
}

const EARLY_STOP_STAGES = Object.freeze(['reglage', 'validation']);

/**
 * Family 3 is analysed at the tuning and validation stages only, families 1 and 2 at the intermediate and final ones.
 * @param {{ stage: string, isFamily3: boolean }} params
 */
export function assertStageMatchesFamily({ stage, isFamily3 }) {
  if (EARLY_STOP_STAGES.includes(stage) !== isFamily3) {
    throw new Error(
      isFamily3
        ? `A family 3 plan is analysed at the stages ${EARLY_STOP_STAGES.join(' and ')}, not ${stage}`
        : `The stage ${stage} is for a family 3 plan (earlyStop)`,
    );
  }
}

/**
 * `--referenceSimulationIds`: family 1 complements simulated for the pairing (family 2 second round), optional.
 * @param {string|undefined} referenceSimulationIdsOption
 * @returns {string[]}
 */
export function parseReferenceSimulationIds(referenceSimulationIdsOption) {
  return referenceSimulationIdsOption ? parseSimulationIds(referenceSimulationIdsOption) : [];
}

/**
 * Analysis run of family 1 or 2 (chosen from the plan), from the passations on the bucket to the completed manifest. The effects are injected,
 * so that the whole sequence is tested without database nor bucket.
 * @param {object} params
 * @param {{ stage: string, simulationIds: string, referenceSimulationIds?: string, referenceTargetCount?: number }} params.options - options of the script (see `AnalyseCapacityEstimation`)
 * @param {object} params.storage - simulation bucket client
 * @param {() => string} params.now - current ISO date
 * @param {() => string} params.generateId - new UUID
 * @param {(params: { passationFeatures: object[], locale: string, logger: object }) => Promise<Map<string, string>>} params.loadCompetenceIndexes
 *   competence index (1.1…) by id, for the final page; an empty map labels competences by id
 * @param {() => Promise<void>} params.publishReport - rebuilds the report of the runs, never throws
 * @param {object} params.logger
 * @param {string|null} [params.campaignId] - campaign the run is a step of: recorded in it when it starts and ends
 * @returns {Promise<object>} the completed manifest
 */
export async function runAnalysis({
  options,
  storage,
  now,
  generateId,
  loadCompetenceIndexes,
  publishReport,
  logger,
  campaignId = null,
}) {
  const { stage } = options;
  const simulationIds = parseSimulationIds(options.simulationIds);
  const simulationManifests = await readSimulationManifests({ storage, simulationIds });
  const runs = assertConsistentRuns(simulationManifests);
  const plan = await storage.readJson({ key: buildRunKeys(simulationIds[0]).plan });
  const isFamily3 = isFamily3Plan(plan);
  // a family 3 plan also names the target profiles of family 2, whose passations it reuses
  const isFamily2 = !isFamily3 && isFamily2Plan(plan);
  if (isFamily2 && !plan.referenceAnalysisId) {
    throw new Error('A family 2 plan needs referenceAnalysisId (final analysis of family 1)');
  }
  if (isFamily3 && !plan.referenceAnalysisId) {
    throw new Error('A family 3 plan needs referenceAnalysisId (final analysis of family 2)');
  }
  assertStageMatchesFamily({ stage, isFamily3 });
  const familyThresholds = isFamily2 ? FAMILY_2_THRESHOLDS : THRESHOLDS;
  const referenceSimulationIds = parseReferenceSimulationIds(options.referenceSimulationIds);

  const manifest = await startAnalysisRun({
    storage,
    now,
    generateId,
    stage,
    simulationIds,
    referenceAnalysisId: isFamily2 || isFamily3 ? plan.referenceAnalysisId : null,
    referenceSimulationIds,
    tuningAnalysisId: options.tuningAnalysisId ?? null,
    campaignId,
    thresholds: isFamily3 ? EARLY_STOP_THRESHOLDS : familyThresholds,
  });
  logger.info(
    `Analyse ${manifest.analysisId} (${stage}) : lancements ${simulationIds.join(', ')}${runs.reusedSimulationIds.length > 0 ? ` (passations réutilisées de ${runs.reusedSimulationIds.join(', ')})` : ''}, plan ${runs.planName}, version ${runs.versionId}`,
  );
  await recordStepInCampaignSafely({ storage, now, campaignId, step: toAnalysisStep(manifest), logger });

  let finalManifest = manifest;
  try {
    const analysePassationsOfFamilyOneOrTwo = isFamily2 ? analyseFamily2Passations : analysePassations;
    const analysePassationsOfFamily = isFamily3 ? analyseFamily3Passations : analysePassationsOfFamilyOneOrTwo;
    const { files, pages, summary } = await analysePassationsOfFamily({
      storage,
      now,
      stage,
      manifest,
      runs,
      simulationIds,
      simulationManifests,
      plan,
      referenceSimulationIds,
      referenceTargetCount: options.referenceTargetCount,
      tuningAnalysisId: options.tuningAnalysisId ?? null,
      loadCompetenceIndexes,
      logger,
    });
    const depositedKeys = await depositOutputs({ storage, files, pages });
    logger.info({ summary }, `Fichiers déposés : ${depositedKeys.join(', ')}`);
    finalManifest = await completeAnalysisRun({
      storage,
      now,
      manifest,
      status: RUN_STATUSES.COMPLETED,
      outputs: { files: depositedKeys, summary },
    });
    return finalManifest;
  } catch (analysisError) {
    // the analysis error is kept even when the interrupted manifest cannot be written
    finalManifest = await completeAnalysisRun({ storage, now, manifest, status: RUN_STATUSES.INTERRUPTED }).catch(
      (manifestError) => {
        throw new AggregateError(
          [analysisError, manifestError],
          'Analysis failed, then its manifest could not be written',
          {
            cause: manifestError,
          },
        );
      },
    );
    throw analysisError;
  } finally {
    await recordStepInCampaignSafely({ storage, now, campaignId, step: toAnalysisStep(finalManifest), logger });
    await publishReport();
  }
}
