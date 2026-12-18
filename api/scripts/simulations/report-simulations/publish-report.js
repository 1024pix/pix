import { buildReport } from './report.js';
import { renderReportHtml } from './report-html.js';

const MANIFEST_KEY_PATTERN = /^(simulations|analyses)\/[^/]+\/manifest\.json$/;
const RUN_PREFIXES = ['simulations/', 'analyses/'];

export const REPORT_KEYS = Object.freeze({
  json: 'rapport/index.json',
  html: 'rapport/index.html',
});

/**
 * @param {string} key
 * @returns {boolean} true for the manifest of a simulation or analysis run
 */
export function isManifestKey(key) {
  return MANIFEST_KEY_PATTERN.test(key);
}

async function readManifests(storage) {
  const keysByPrefix = await Promise.all(RUN_PREFIXES.map((prefix) => storage.listKeys({ prefix })));
  const manifestKeys = keysByPrefix.flat().filter(isManifestKey).toSorted();
  return Promise.all(manifestKeys.map((key) => storage.readJson({ key })));
}

/**
 * Rebuilds the report of every run from the manifests on the bucket, then deposits it (JSON and HTML page).
 * @param {{ storage: object, now: () => string }} params
 * @returns {Promise<object>} the report
 */
export async function publishReport({ storage, now }) {
  const report = buildReport(await readManifests(storage), now());
  await storage.uploadJson({ key: REPORT_KEYS.json, value: report });
  await storage.uploadHtml({ key: REPORT_KEYS.html, html: renderReportHtml(report) });
  return report;
}

/**
 * Rebuilds the report at the end of a run, failed or not: its own failure is only logged, never thrown,
 * so it never hides the result of the run.
 * @param {{ storage: object, now: () => string, logger: object }} params
 */
export async function publishReportSafely({ storage, now, logger }) {
  try {
    await publishReport({ storage, now });
    logger.info(`Rapport des lancements mis à jour (${REPORT_KEYS.html})`);
  } catch (reportError) {
    logger.warn({ err: reportError }, 'Rapport des lancements non mis à jour');
  }
}
