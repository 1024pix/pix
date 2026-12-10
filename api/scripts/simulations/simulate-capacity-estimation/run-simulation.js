import { buildAnalysisKeys } from '../analyse-capacity-estimation/analysis-run.js';
import { createBatchRecordsGenerator } from './batch-records.js';
import { resolveCapacityGrid } from './capacity-grid.js';
import { assertValidCellConfigurations, expandGrid, parseSimulationPlan } from './configuration.js';
import { buildRunKeys, planBatches } from './passation-files.js';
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

// the plan is read on the bucket (not versioned): its key is recorded in the manifest and shown in the reports
async function loadSimulationPlan(storage, planKey) {
  const planText = await storage.readText({ key: planKey }).catch((readError) => {
    throw new Error(`Simulation plan not found on the bucket: ${planKey}`, { cause: readError });
  });
  return { plan: parseSimulationPlan(JSON.parse(planText)), planHash: computePlanHash(planText) };
}

async function loadCellKeysToComplete(storage, fromAnalysisId) {
  if (!fromAnalysisId) {
    return null;
  }
  return parseCellsToComplete(await storage.readJson({ key: buildAnalysisKeys(fromAnalysisId).cellsToComplete }));
}

/**
 * Simulation run of family 1, from the plan on the bucket to the completed manifest. The effects are injected,
 * so that the whole sequence (plan, bank, cells to complete, resumption) is tested without database nor bucket.
 * @param {object} params
 * @param {object} params.options - options of the script (see `SimulateCapacityEstimation`)
 * @param {object} params.storage - simulation bucket client
 * @param {(versionId: number) => Promise<object>} params.loadVersion - version with its `challengesConfiguration`
 * @param {(params: { locale: string, version: object }) => Promise<object[]>} params.findChallenges - calibrated challenges
 * @param {() => string} params.now - current ISO date
 * @param {() => string} params.generateId - new UUID
 * @param {() => number} params.measureMilliseconds - current time in milliseconds, for the progress
 * @param {Record<string, string|undefined>} params.environment - reads the deployed commit
 * @param {() => Promise<void>} params.publishReport - rebuilds the report of the runs, never throws
 * @param {object} params.logger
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
}) {
  assertKindMatchesSmokeTest(options);
  const { plan: writtenPlan, planHash } = await loadSimulationPlan(storage, options.planKey);
  const loadedVersion = await loadVersion(options.versionId);
  const challenges = await findChallenges({ locale: writtenPlan.locale, version: loadedVersion });
  // the use case gets every challenge and filters them itself; the recorded bank is the one actually simulated
  const simulatedChallenges = selectSimulatedChallenges(challenges, {
    accessibilityAdjustmentNeeded: writtenPlan.accessibilityAdjustmentNeeded,
  });
  const { plan, capacityFromBank } = resolveCapacityGrid(
    writtenPlan,
    simulatedChallenges.map((challenge) => challenge.difficulty),
  );
  if (capacityFromBank) {
    logger.info(
      { capacityFromBank },
      `θ tirés de la banque : de ${capacityFromBank.from} à ${capacityFromBank.to} par pas de ${capacityFromBank.step} (${capacityFromBank.rank}e difficulté : ${capacityFromBank.lowDifficulty} et ${capacityFromBank.highDifficulty})`,
    );
  }
  logger.info(
    `Banque chargée : ${simulatedChallenges.length} questions calibrées simulées sur ${challenges.length} (${plan.locale})`,
  );

  const cellKeysToComplete = await loadCellKeysToComplete(storage, options.fromAnalysisId);
  const cells = resolveRunCells({ cells: expandGrid(plan.grid), smokeTest: options.smokeTest, cellKeysToComplete });
  assertValidCellConfigurations({
    versionConfiguration: loadedVersion.challengesConfiguration,
    planOverrides: plan.challengesConfiguration,
    cells,
  });
  const range = resolvePassationRange(options);
  const batches = planBatches({ cells, ...range, batchSize: options.batchSize });
  const expectedParameters = {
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
    assertResumable(
      await storage.readJson({ key: buildRunKeys(options.resumeSimulationId).manifest }),
      expectedParameters,
    );
    manifest = await resumeSimulationRun({ storage, now, simulationId: options.resumeSimulationId });
  } else {
    manifest = await startSimulationRun({
      storage,
      now,
      generateId,
      manifestFields: {
        ...expectedParameters,
        planName: plan.name,
        planKey: options.planKey,
        versionConfiguration: loadedVersion.challengesConfiguration,
        deployedCommit: readDeployedCommit(environment),
        capacityFromBank,
      },
      plan,
      bankEntries: simulatedChallenges.map(toBankEntry),
    });
  }
  logger.info(
    `Lancement ${manifest.simulationId} (${options.kind}) : ${cells.length} cellules, passations ${range.from} à ${range.to}, ${batches.length} lots`,
  );

  const startedAtMilliseconds = measureMilliseconds();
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
    await publishReport();
  }
}
