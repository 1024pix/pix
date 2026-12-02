import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { buildAnalysisKeys } from './analysis-run.js';
import { renderResultsHtml } from './results-html.js';
import { buildResultsPageData } from './results-page.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables
// eslint-disable-next-line n/no-process-env
const environment = process.env;

/**
 * Page of a final analysis already on the bucket (deposited before the page existed, or to refresh it):
 * reads `resultats.json` and `controles-prealables.json`, deposits `rapport.html` next to them.
 */
export class RenderResultsPage extends Script {
  constructor() {
    super({
      description: 'Page HTML des résultats d’une analyse finale, déposée sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        analysisId: { type: 'string', demandOption: true, description: 'UUID de l’analyse finale' },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const analysisKeys = buildAnalysisKeys(options.analysisId);
    const results = await storage.readJson({ key: analysisKeys.results });
    const preliminaryChecks = await storage.readJson({ key: analysisKeys.preliminaryChecks }).catch(() => null);
    const html = renderResultsHtml(
      buildResultsPageData({ results, preliminaryChecks, generatedAt: new Date().toISOString() }),
    );
    await storage.uploadHtml({ key: analysisKeys.resultsPage, html });
    logger.info(`Page des résultats déposée : ${analysisKeys.resultsPage}`);
  }
}

await ScriptRunner.execute(import.meta.url, RenderResultsPage);
