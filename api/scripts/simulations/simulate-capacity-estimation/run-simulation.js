import { buildAnalysisKeys } from '../analyse-capacity-estimation/analysis-run.js';
import { recordStepInCampaignSafely } from '../shared/campaign-store.js';
import { CAMPAIGN_STEPS, toSimulationStep } from '../shared/campaigns.js';
import { createBatchRecordsGenerator } from './batch-records.js';
import { resolveCapacityGrid, resolveEarlyStopThresholdGrid } from './capacity-grid.js';
import { assertValidCellConfigurations, expandGrid, parseSimulationPlan } from './configuration.js';
import { muteFallbackWarnings } from './fallback-warnings.js';
import { buildRunKeys, planBatches } from './passation-files.js';
import { findReuseIncompatibilities, findReuseWarnings, parseReusedSimulationIds, splitReusedCells } from './reuse.js';
import { computePlanHash, resumeSimulationRun, runBatches, startSimulationRun } from './run-lifecycle.js';
import {
  assertKindMatchesSmokeTest,
  assertResumable,
  describeProgress,
  parseCellsToComplete,
  readDeployedCommit,
  resolvePassationRange,
  resolveRunCells,
} from './run-parameters.js';
import { selectSimulatedChallenges, toBankEntry } from './simulated-bank.js';
import { assertTargetProfilesInBank, describeTargetProfileSummary, summarizeTargetProfile } from './target-profile.js';

/**
 * Cells file of the intermediate analysis read by a run: the family 1 twins for the family 1 complement
 * (`cellules-famille-1-a-completer.json`), the undecided cells otherwise (`cellules-a-completer.json`).
 * @param {{ fromAnalysisId: string, kind: string }} params
 * @returns {string} key of the file on the bucket
 */
export function selectCellsToCompleteKey({ fromAnalysisId, kind }) {
  const analysisKeys = buildAnalysisKeys(fromAnalysisId);
  return kind === CAMPAIGN_STEPS.PAIRING_COMPLEMENT
    ? analysisKeys.referenceCellsToComplete
    : analysisKeys.cellsToComplete;
}

// the plan is read on the bucket (not versioned): its key is recorded in the manifest and shown in the reports
async function loadSimulationPlan(storage, planKey) {
  const planText = await storage.readText({ key: planKey }).catch((readError) => {
    throw new Error(`Simulation plan not found on the bucket: ${planKey}`, { cause: readError });
  });
  return { plan: parseSimulationPlan(JSON.parse(planText)), planHash: computePlanHash(planText) };
}

async function loadCellKeysToComplete(storage, { fromAnalysisId, kind }) {
  if (!fromAnalysisId) {
    return null;
  }
  return parseCellsToComplete(await storage.readJson({ key: selectCellsToCompleteKey({ fromAnalysisId, kind }) }));
}

async function loadReusedRun(storage, simulationId) {
  const runKeys = buildRunKeys(simulationId);
  const [manifest, plan, bankEntries, depositedKeys] = await Promise.all([
    storage.readJson({ key: runKeys.manifest }),
    storage.readJson({ key: runKeys.plan }),
    storage.readJson({ key: runKeys.bank }),
    storage.listKeys({ prefix: runKeys.passationsPrefix }),
  ]).catch((readError) => {
    throw new Error(`Reused simulation run ${simulationId} not found on the bucket`, { cause: readError });
  });
  return { simulationId, manifest, plan, bankEntries, depositedKeys };
}

// previous runs whose passations are identical to the ones of this run (same seeds, same conditions)
async function loadReusedRuns({ storage, reusedSimulationIds, current, logger }) {
  const reusedRuns = await Promise.all(reusedSimulationIds.map((simulationId) => loadReusedRun(storage, simulationId)));
  const incompatibilities = reusedRuns.flatMap((reused) =>
    findReuseIncompatibilities({ current, reused }).map((reason) => `${reused.simulationId}: ${reason}`),
  );
  if (incompatibilities.length > 0) {
    throw new Error(`Cannot reuse the passations of previous runs: ${incompatibilities.join('; ')}`);
  }
  reusedRuns.flatMap((reused) => findReuseWarnings({ current, reused })).forEach((warning) => logger.warn(warning));
  return reusedRuns;
}

// the final manifest is read back from the bucket (completed or interrupted); never hides the result of the run
async function recordFinalStepInCampaign({ storage, now, campaignId, simulationId, logger }) {
  if (!campaignId) {
    return;
  }
  const finalManifest = await storage.readJson({ key: buildRunKeys(simulationId).manifest }).catch((readError) => {
    logger.warn({ err: readError }, `Manifeste de ${simulationId} illisible : campagne ${campaignId} non mise à jour`);
    return null;
  });
  if (finalManifest) {
    await recordStepInCampaignSafely({ storage, now, campaignId, step: toSimulationStep(finalManifest), logger });
  }
}

/**
 * Simulation run of family 1, from the plan on the bucket to the completed manifest. The effects are injected,
 * so that the whole sequence (plan, bank, cells to complete, resumption) is tested without database nor bucket.
 * @param {object} params
 * @param {object} params.options - options of the script (see `SimulateCapacityEstimation`); with
 *   `reuseSimulationIds`, the cells already simulated by these runs over the same range are not simulated again:
 *   the run records them, and the analysis reads their passations in the reused runs
 * @param {object} params.storage - simulation bucket client
 * @param {(versionId: number) => Promise<object>} params.loadVersion - version with its `challengesConfiguration`
 * @param {(params: { locale: string, version: object }) => Promise<object[]>} params.findChallenges - calibrated challenges
 * @param {() => string} params.now - current ISO date
 * @param {() => string} params.generateId - new UUID
 * @param {() => number} params.measureMilliseconds - current time in milliseconds, for the progress
 * @param {Record<string, string|undefined>} params.environment - reads the deployed commit
 * @param {() => Promise<void>} params.publishReport - rebuilds the report of the runs, never throws
 * @param {object} params.logger
 * @param {string|null} [params.campaignId] - campaign the run is a step of: recorded in it when it starts and ends
 * @returns {Promise<object>} the completed manifest
 */
export async function runSimulation({
  options,
  storage,
  loadVersion,
  findChallenges,
  now,
  generateId,
  measureMilliseconds,
  environment,
  publishReport,
  logger,
  campaignId = null,
}) {
  assertKindMatchesSmokeTest(options);
  const reusedSimulationIds = parseReusedSimulationIds(options.reuseSimulationIds);
  if (options.smokeTest && reusedSimulationIds.length > 0) {
    throw new Error('A smoke test cannot reuse the passations of previous runs');
  }
  const { plan: writtenPlan, planHash } = await loadSimulationPlan(storage, options.planKey);
  const loadedVersion = await loadVersion(options.versionId);
  const challenges = await findChallenges({ locale: writtenPlan.locale, version: loadedVersion });
  // the use case gets every challenge and filters them itself; the recorded bank is the one actually simulated
  const simulatedChallenges = selectSimulatedChallenges(challenges, {
    accessibilityAdjustmentNeeded: writtenPlan.accessibilityAdjustmentNeeded,
  });
  const { plan: bankResolvedPlan, capacityFromBank } = resolveCapacityGrid(
    writtenPlan,
    simulatedChallenges.map((challenge) => challenge.difficulty),
  );
  const { plan, capacityFromEarlyStopThreshold } = resolveEarlyStopThresholdGrid(bankResolvedPlan, simulatedChallenges);
  if (capacityFromEarlyStopThreshold) {
    logger.info(
      { capacityFromEarlyStopThreshold },
      `θ autour du seuil de l'arrêt anticipé : θ_seuil = ${capacityFromEarlyStopThreshold.thetaThreshold} (${capacityFromEarlyStopThreshold.numberOfEasiestChallenges} questions les plus faciles), θ simulés ${capacityFromEarlyStopThreshold.capacities.join(', ')}`,
    );
  }
  if (capacityFromBank) {
    logger.info(
      { capacityFromBank },
      `θ tirés de la banque : de ${capacityFromBank.from} à ${capacityFromBank.to} par pas de ${capacityFromBank.step} (${capacityFromBank.rank}e difficulté : ${capacityFromBank.lowDifficulty} et ${capacityFromBank.highDifficulty})`,
    );
  }
  logger.info(
    `Banque chargée : ${simulatedChallenges.length} questions calibrées simulées sur ${challenges.length} (${plan.locale})`,
  );
  const targetProfileSummaries = (plan.targetProfiles ?? []).map((targetProfile) =>
    summarizeTargetProfile({ targetProfile, challenges: simulatedChallenges }),
  );
  targetProfileSummaries.forEach((targetProfileSummary) =>
    logger.info({ targetProfileSummary }, describeTargetProfileSummary(targetProfileSummary)),
  );
  assertTargetProfilesInBank(targetProfileSummaries);

  const cellKeysToComplete = await loadCellKeysToComplete(storage, options);
  const planCells = resolveRunCells({ cells: expandGrid(plan.grid), smokeTest: options.smokeTest, cellKeysToComplete });
  assertValidCellConfigurations({
    versionConfiguration: loadedVersion.challengesConfiguration,
    planOverrides: plan.challengesConfiguration,
    cells: planCells,
  });
  const range = resolvePassationRange(options);
  const bankEntries = simulatedChallenges.map(toBankEntry);
  const deployedCommit = readDeployedCommit(environment);
  const reusedRuns = await loadReusedRuns({
    storage,
    reusedSimulationIds,
    current: {
      versionId: options.versionId,
      versionConfiguration: loadedVersion.challengesConfiguration,
      plan,
      bankEntries,
      deployedCommit,
    },
    logger,
  });
  const { cellsToSimulate: cells, reusedPassations } = splitReusedCells({ cells: planCells, ...range, reusedRuns });
  const batches = planBatches({ cells, ...range, batchSize: options.batchSize });
  const runParameters = {
    planHash,
    versionId: options.versionId,
    kind: options.kind,
    ...range,
    numberOfCells: cells.length,
    batchSize: options.batchSize ?? null,
    fromAnalysisId: options.fromAnalysisId ?? null,
  };

  let manifest;
  if (options.resumeSimulationId) {
    assertResumable(await storage.readJson({ key: buildRunKeys(options.resumeSimulationId).manifest }), {
      ...runParameters,
      reusedSimulationIds: reusedSimulationIds.join(','),
    });
    manifest = await resumeSimulationRun({ storage, now, simulationId: options.resumeSimulationId });
  } else {
    manifest = await startSimulationRun({
      storage,
      now,
      generateId,
      manifestFields: {
        ...runParameters,
        planName: plan.name,
        planKey: options.planKey,
        versionConfiguration: loadedVersion.challengesConfiguration,
        deployedCommit,
        capacityFromBank,
        capacityFromEarlyStopThreshold,
        reusedSimulationIds,
        reusedPassations,
        campaignId,
      },
      plan,
      bankEntries,
    });
  }
  const numberOfReusedCells = reusedPassations.reduce((total, { cellKeys }) => total + cellKeys.length, 0);
  logger.info(
    `Lancement ${manifest.simulationId} (${options.kind}) : ${cells.length} cellules simulées, ${numberOfReusedCells} réutilisées, passations ${range.from} à ${range.to}, ${batches.length} lots`,
  );

  const runCampaignId = manifest.links?.campaignId ?? null;
  await recordStepInCampaignSafely({
    storage,
    now,
    campaignId: runCampaignId,
    step: toSimulationStep(manifest),
    logger,
  });

  const startedAtMilliseconds = measureMilliseconds();
  const fallbackWarnings = muteFallbackWarnings();
  try {
    return await runBatches({
      storage,
      now,
      manifest,
      batches,
      generateBatchRecords: createBatchRecordsGenerator({
        loadedVersion,
        planOverrides: plan.challengesConfiguration,
        challenges,
        locale: plan.locale,
        accessibilityAdjustmentNeeded: plan.accessibilityAdjustmentNeeded,
        targetProfiles: plan.targetProfiles,
        simulationId: manifest.simulationId,
        planName: plan.name,
      }),
      onBatchDeposited: ({ batch, depositedCount, missingCount }) => {
        const progress = describeProgress({
          depositedCount,
          missingCount,
          elapsedMilliseconds: measureMilliseconds() - startedAtMilliseconds,
        });
        logger.info(
          { progress },
          `Lot ${depositedCount}/${missingCount} déposé : ${batch.cellKey} (${batch.from}–${batch.to})`,
        );
      },
    });
  } finally {
    fallbackWarnings.restore();
    if (fallbackWarnings.countMuted() > 0) {
      logger.info(
        `${fallbackWarnings.countMuted()} positions imposées non servies par le profil (avertissements de l'algorithme masqués, mesurés par l'analyse)`,
      );
    }
    await recordFinalStepInCampaign({
      storage,
      now,
      campaignId: runCampaignId,
      simulationId: manifest.simulationId,
      logger,
    });
    await publishReport();
  }
}
