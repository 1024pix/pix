import { randomUUID } from 'node:crypto';

import * as versionApi from '../../../src/certification/configuration/application/api/version-api.js';
import * as calibratedChallengeRepository from '../../../src/certification/evaluation/infrastructure/repositories/calibrated-challenge-repository.js';
import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { publishReportSafely } from '../report-simulations/publish-report.js';
import { SIMULATION_KINDS } from '../shared/manifests.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { selectSimulatedChallenges, summarizeBank, toBankEntry } from './bank-summary.js';
import { createBatchRecordsGenerator } from './batch-records.js';
import { resolveCapacityGrid } from './capacity-grid.js';
import { assertValidCellConfigurations, expandGrid, parseSimulationPlan } from './configuration.js';
import { buildRunKeys, planBatches } from './passation-files.js';
import { computePlanHash, resumeSimulationRun, runBatches, startSimulationRun } from './run-lifecycle.js';
import {
  assertResumable,
  describeProgress,
  parseCellsToComplete,
  readDeployedCommit,
  resolvePassationRange,
  resolveRunCells,
} from './run-parameters.js';

const CELLS_TO_COMPLETE_FILE = 'cellules-a-completer.json';
// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables and deployed commit
// eslint-disable-next-line n/no-process-env
const environment = process.env;

function now() {
  return new Date().toISOString();
}

// the plan is read on the bucket (not versioned): its key is recorded in the manifest and shown in the reports
async function loadSimulationPlan(storage, planKey) {
  const planText = await storage.readText({ key: planKey }).catch((readError) => {
    throw new Error(`Simulation plan not found on the bucket: ${planKey}`, { cause: readError });
  });
  return { plan: parseSimulationPlan(JSON.parse(planText)), planHash: computePlanHash(planText) };
}

async function loadVersion(versionId) {
  const version = await versionApi.getById({ id: versionId });
  if (!version) {
    throw new Error(`Version ${versionId} not found (does it have at least one tube in certification_versions_tubes?)`);
  }
  return version;
}

async function loadCellKeysToComplete(storage, fromAnalysisId) {
  if (!fromAnalysisId) {
    return null;
  }
  return parseCellsToComplete(await storage.readJson({ key: `analyses/${fromAnalysisId}/${CELLS_TO_COMPLETE_FILE}` }));
}

export class SimulateCapacityEstimation extends Script {
  constructor() {
    super({
      description:
        'Simulation de la famille 1 (estimation de la capacité) : passations déposées sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        versionId: { type: 'number', demandOption: true, description: 'Version du référentiel (ex. 23)' },
        planKey: {
          type: 'string',
          demandOption: true,
          description: 'Chemin du plan de simulation (JSON) sur le bucket, ex. plans/20261202/famille-1.json',
        },
        kind: { type: 'string', choices: SIMULATION_KINDS, demandOption: true, description: 'Type de lancement' },
        from: { type: 'number', default: 0, description: 'Premier numéro de passation (inclus)' },
        to: { type: 'number', default: 200, description: 'Dernier numéro de passation (exclu)' },
        batchSize: { type: 'number', description: 'Passations par lot (par défaut : un lot par cellule)' },
        fromAnalysisId: { type: 'string', description: 'UUID de l’analyse intermédiaire : cellules à compléter' },
        resumeSimulationId: { type: 'string', description: 'UUID du lancement interrompu à reprendre' },
        smokeTest: { type: 'boolean', default: false, description: 'Essai E1 : 3 cellules × 10 passations' },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const { plan: writtenPlan, planHash } = await loadSimulationPlan(storage, options.planKey);
    const loadedVersion = await loadVersion(options.versionId);
    const challenges = await calibratedChallengeRepository.findActiveFlashCompatible({
      locale: writtenPlan.locale,
      version: loadedVersion,
    });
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
    const bankSummary = summarizeBank(simulatedChallenges);
    logger.info(
      { bankSummary },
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
        generateId: randomUUID,
        manifestFields: {
          ...expectedParameters,
          planName: plan.name,
          planKey: options.planKey,
          versionConfiguration: loadedVersion.challengesConfiguration,
          deployedCommit: readDeployedCommit(environment),
          fromAnalysisId: options.fromAnalysisId ?? null,
          capacityFromBank,
        },
        plan,
        bankEntries: simulatedChallenges.map(toBankEntry),
        bankSummary,
      });
    }
    logger.info(
      `Lancement ${manifest.simulationId} (${options.kind}) : ${cells.length} cellules, passations ${range.from} à ${range.to}, ${batches.length} lots`,
    );

    const startedAtMilliseconds = Date.now();
    let completedManifest;
    try {
      completedManifest = await runBatches({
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
            elapsedMilliseconds: Date.now() - startedAtMilliseconds,
          });
          logger.info(
            { progress },
            `Lot ${depositedCount}/${missingCount} déposé : ${batch.cellKey} (${batch.from}–${batch.to})`,
          );
        },
      });
    } finally {
      await publishReportSafely({ storage, now, logger });
    }

    logger.info(
      { outputs: completedManifest.outputs },
      `Lancement ${completedManifest.simulationId} ${completedManifest.status} : ${completedManifest.outputs.numberOfPassations} passations`,
    );
  }
}

await ScriptRunner.execute(import.meta.url, SimulateCapacityEstimation);
