import { randomUUID } from 'node:crypto';

import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import * as competenceRepository from '../../../src/shared/infrastructure/repositories/competence-repository.js';
import { publishReportSafely } from '../report-simulations/publish-report.js';
import { ANALYSIS_STAGES, RUN_STATUSES } from '../shared/manifests.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { assertConsistentRuns, assertNoDuplicatePassations, parseSimulationIds } from './analysis-inputs.js';
import { completeAnalysisRun, readRunPassations, readSimulationManifests, startAnalysisRun } from './analysis-run.js';
import { summarizeCells } from './cell-statistics.js';
import { createChallengeExposureCollector, summarizeExposure } from './exposure.js';
import { buildRunConfiguration, toPassationFeatures } from './features.js';
import { summarizePreliminaryChecks } from './preliminary-checks.js';
import { buildSimulationConfiguration } from './simulation-configuration.js';
import { ANALYSIS_STAGE, buildStageOutputs } from './stage-outputs.js';
import { CURRENT_SETTING, THRESHOLDS } from './thresholds.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables
// eslint-disable-next-line n/no-process-env
const environment = process.env;
const PROGRESS_EVERY_PASSATIONS = 10_000;

function now() {
  return new Date().toISOString();
}

async function summarizePassations({ storage, simulationIds, runConfiguration, logger }) {
  const passationFeatures = [];
  const challengeExposure = createChallengeExposureCollector();
  for await (const passationRecord of readRunPassations({ storage, simulationIds })) {
    passationFeatures.push(toPassationFeatures(passationRecord, { runConfiguration }));
    challengeExposure.add(passationRecord);
    if (passationFeatures.length % PROGRESS_EVERY_PASSATIONS === 0) {
      logger.info(`${passationFeatures.length} passations lues`);
    }
  }
  return { passationFeatures, challengeExposure };
}

// competence index (1.1, 1.2…) by id, read in the referential; without it, the page labels competences by id
async function loadCompetenceIndexes({ passationFeatures, locale, logger }) {
  const competenceIds = [...new Set(passationFeatures.flatMap((features) => Object.keys(features.competenceCounts)))];
  try {
    const competences = await competenceRepository.findByRecordIds({ competenceIds, locale });
    return new Map(competences.map((competence) => [competence.id, competence.index]));
  } catch (referentialError) {
    logger.warn({ err: referentialError }, 'Index des compétences non lus : compétences affichées par identifiant');
    return new Map();
  }
}

export class AnalyseCapacityEstimation extends Script {
  constructor() {
    super({
      description:
        'Analyse de la famille 1 (estimation de la capacité) : lit les passations sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        simulationIds: {
          type: 'string',
          demandOption: true,
          description: 'UUID des lancements à lire, séparés par des virgules',
        },
        stage: {
          type: 'string',
          choices: ANALYSIS_STAGES,
          demandOption: true,
          description: 'Analyse intermédiaire ou finale',
        },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const simulationIds = parseSimulationIds(options.simulationIds);
    const simulationManifests = await readSimulationManifests({ storage, simulationIds });
    const runs = assertConsistentRuns(simulationManifests);
    const plan = await storage.readJson({ key: buildRunKeys(simulationIds[0]).plan });
    const runConfiguration = buildRunConfiguration({
      versionConfiguration: simulationManifests[0].versionConfiguration ?? null,
      planOverrides: plan.challengesConfiguration,
    });

    const manifest = await startAnalysisRun({
      storage,
      now,
      generateId: randomUUID,
      stage: options.stage,
      simulationIds,
      thresholds: THRESHOLDS,
    });
    logger.info(
      `Analyse ${manifest.analysisId} (${options.stage}) : lancements ${simulationIds.join(', ')}, plan ${runs.planName}, version ${runs.versionId}`,
    );

    try {
      const { passationFeatures, challengeExposure } = await summarizePassations({
        storage,
        simulationIds,
        runConfiguration,
        logger,
      });
      assertNoDuplicatePassations(passationFeatures);
      const preliminaryChecks = summarizePreliminaryChecks(passationFeatures);
      const cellStatistics = summarizeCells(passationFeatures, {
        runConfiguration,
        thresholds: THRESHOLDS,
      });
      const { files, pages, summary } = buildStageOutputs({
        stage: options.stage,
        manifest,
        runs,
        preliminaryChecks,
        cellStatistics,
        thresholds: THRESHOLDS,
        currentSetting: CURRENT_SETTING,
        generatedAt: now(),
        configuration: buildSimulationConfiguration({ plan, runConfiguration }),
        exposure: summarizeExposure({
          passationFeatures,
          distinctChallengesByCell: challengeExposure.countByCell(),
          distinctChallengesBySetting: challengeExposure.countBySetting(),
          indexByCompetenceId:
            options.stage === ANALYSIS_STAGE.FINAL
              ? await loadCompetenceIndexes({ passationFeatures, locale: plan.locale, logger })
              : new Map(),
        }),
      });
      for (const { key, value } of files) {
        await storage.uploadJson({ key, value });
      }
      for (const { key, html } of pages) {
        await storage.uploadHtml({ key, html });
      }
      const depositedKeys = [...files, ...pages].map(({ key }) => key);
      logger.info({ summary }, `Fichiers déposés : ${depositedKeys.join(', ')}`);

      await completeAnalysisRun({
        storage,
        now,
        manifest,
        status: RUN_STATUSES.COMPLETED,
        outputs: { files: depositedKeys, summary },
      });
    } catch (analysisError) {
      // the analysis error is kept even when the interrupted manifest cannot be written
      await completeAnalysisRun({ storage, now, manifest, status: RUN_STATUSES.INTERRUPTED }).catch((manifestError) => {
        throw new AggregateError(
          [analysisError, manifestError],
          'Analysis failed, then its manifest could not be written',
          {
            cause: manifestError,
          },
        );
      });
      throw analysisError;
    } finally {
      await publishReportSafely({ storage, now, logger });
    }
  }
}

await ScriptRunner.execute(import.meta.url, AnalyseCapacityEstimation);
