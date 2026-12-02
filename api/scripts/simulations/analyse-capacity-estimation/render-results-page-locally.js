// Results page from files downloaded from the bucket, without database, cache or bucket access:
//   node scripts/simulations/analyse-capacity-estimation/render-results-page-locally.js \
//     --results resultats.json [--checks controles-prealables.json] --output rapport.html
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { renderResultsHtml } from './results-html.js';
import { buildResultsPageData } from './results-page.js';

async function readJsonFile(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

const { values: options } = parseArgs({
  options: {
    results: { type: 'string' },
    checks: { type: 'string' },
    output: { type: 'string', default: 'rapport.html' },
  },
});
if (!options.results) {
  throw new Error('--results expects the path of a resultats.json file');
}

const results = await readJsonFile(options.results);
const preliminaryChecks = options.checks ? await readJsonFile(options.checks) : null;
const html = renderResultsHtml(
  buildResultsPageData({ results, preliminaryChecks, generatedAt: new Date().toISOString() }),
);
await writeFile(options.output, html);
process.stdout.write(`Page des résultats écrite : ${options.output}\n`);
