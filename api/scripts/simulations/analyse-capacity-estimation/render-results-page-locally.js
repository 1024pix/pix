// Results page from files downloaded from the bucket, without database, cache or bucket access:
//   node scripts/simulations/analyse-capacity-estimation/render-results-page-locally.js \
//     --results resultats.json [--checks controles-prealables.json] [--plan plan.json] --output rapport.html
// --plan: plan.json of a simulation run, for results computed before the configuration was recorded in them.
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { buildRunConfiguration } from './features.js';
import { renderResultsHtml } from './results-html.js';
import { buildResultsPageData } from './results-page.js';
import { buildSimulationConfiguration } from './simulation-configuration.js';

async function readJsonFile(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

const { values: options } = parseArgs({
  options: {
    results: { type: 'string' },
    checks: { type: 'string' },
    plan: { type: 'string' },
    output: { type: 'string', default: 'rapport.html' },
  },
});
if (!options.results) {
  throw new Error('--results expects the path of a resultats.json file');
}

const storedResults = await readJsonFile(options.results);
const plan = options.plan ? await readJsonFile(options.plan) : null;
const configuration =
  storedResults.configuration ??
  (plan
    ? buildSimulationConfiguration({
        plan,
        runConfiguration: buildRunConfiguration({
          versionConfiguration: null,
          planOverrides: plan.challengesConfiguration,
        }),
      })
    : null);
const results = { ...storedResults, configuration };
const preliminaryChecks = options.checks ? await readJsonFile(options.checks) : null;
const html = renderResultsHtml(
  buildResultsPageData({ results, preliminaryChecks, generatedAt: new Date().toISOString() }),
);
await writeFile(options.output, html);
process.stdout.write(`Page des résultats écrite : ${options.output}\n`);
