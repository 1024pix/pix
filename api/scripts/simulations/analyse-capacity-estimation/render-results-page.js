import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { buildAnalysisKeys } from './analysis-run.js';
import { buildRunConfiguration } from './features.js';
import { renderResultsPageOfFamily } from './results-page-of-family.js';
import { buildSimulationConfiguration } from './simulation-configuration.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables
// eslint-disable-next-line n/no-process-env
const environment = process.env;

// results computed before the configuration was recorded: rebuilt from the plan and manifest of the first run read
async function readConfiguration(storage, results) {
  if (results.configuration) {
    return results.configuration;
  }
  const runKeys = buildRunKeys(results.simulationIds[0]);
  const [plan, simulationManifest] = await Promise.all([
    storage.readJson({ key: runKeys.plan }),
    storage.readJson({ key: runKeys.manifest }),
  ]);
  const runConfiguration = buildRunConfiguration({
    versionConfiguration: simulationManifest.versionConfiguration ?? null,
    planOverrides: plan.challengesConfiguration,
  });
  return buildSimulationConfiguration({ plan, runConfiguration });
}

/**
 * Page of a final analysis already on the bucket (deposited before the page existed, or to refresh it):
 * reads `resultats.json` and `controles-prealables.json`, deposits `rapport.html` next to them.
 */
export class RenderResultsPage extends Script {
  constructor() {
    super({
      description:
        'Page HTML des résultats d’une analyse (famille 1 ou 2 : finale ; famille 3 : réglage ou validation), régénérée à partir de resultats.json et déposée sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        analysisId: { type: 'string', demandOption: true, description: 'UUID de l’analyse' },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const analysisKeys = buildAnalysisKeys(options.analysisId);
    const storedResults = await storage.readJson({ key: analysisKeys.results });
    const results = { ...storedResults, configuration: await readConfiguration(storage, storedResults) };
    const preliminaryChecks = await storage.readJson({ key: analysisKeys.preliminaryChecks }).catch(() => null);
    const html = renderResultsPageOfFamily({ results, preliminaryChecks, generatedAt: new Date().toISOString() });
    await storage.uploadHtml({ key: analysisKeys.resultsPage, html });
    logger.info(`Page des résultats déposée : ${analysisKeys.resultsPage}`);
  }
}

await ScriptRunner.execute(import.meta.url, RenderResultsPage);
