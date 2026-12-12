import { buildAnalysisKeys } from './analysis-run.js';
import { buildCellsToComplete } from './decisions.js';
import { buildResults } from './results.js';
import { renderResultsHtml } from './results-html.js';
import { buildResultsPageData } from './results-page.js';

export const ANALYSIS_STAGE = Object.freeze({ INTERMEDIATE: 'intermediaire', FINAL: 'finale' });

/**
 * Files deposited by an analysis, and the summary of its manifest:
 * - both stages: `controles-prealables.json`;
 * - intermediate stage: `cellules-a-completer.json` (cells undecided on H1.1 to H1.3, read by the second round);
 * - final stage: `resultats.json`, and its HTML page `rapport.html` (in `pages`).
 * @param {object} params
 * @param {string} params.stage
 * @param {object} params.manifest - manifest of the analysis run
 * @param {{ planName: string, planHash: string, versionId: number }} params.runs
 * @param {object} params.preliminaryChecks
 * @param {object[]} params.cellStatistics
 * @param {object} params.thresholds
 * @param {object} params.currentSetting
 * @param {object[]} [params.departureEffects] - effect of the starting capacity (final stage), see `computeDepartureEffects`
 * @param {string} params.generatedAt - ISO date shown on the results page
 * @param {object|null} [params.configuration] - fixed settings and grid of the run (final stage), see `buildSimulationConfiguration`
 * @param {object|null} [params.exposure] - exposure of challenges and competences (final stage), see `summarizeExposure`
 * @returns {{ files: { key: string, value: object }[], pages: { key: string, html: string }[], summary: object }}
 */
export function buildStageOutputs({
  stage,
  manifest,
  runs,
  preliminaryChecks,
  cellStatistics,
  thresholds,
  currentSetting,
  generatedAt,
  departureEffects = [],
  exposure = null,
  configuration = null,
}) {
  const analysisKeys = buildAnalysisKeys(manifest.analysisId);
  const preliminaryChecksFile = { key: analysisKeys.preliminaryChecks, value: preliminaryChecks };
  const commonSummary = {
    numberOfPassations: preliminaryChecks.numberOfPassations,
    shortPassationShare: preliminaryChecks.shortPassations.share,
    competenceGapViolationShare: preliminaryChecks.competenceGap.share,
    numberOfCells: cellStatistics.length,
    passedCells: cellStatistics.filter((cell) => cell.passed).length,
  };

  if (stage === ANALYSIS_STAGE.INTERMEDIATE) {
    const cellsToComplete = buildCellsToComplete(cellStatistics);
    return {
      files: [preliminaryChecksFile, { key: analysisKeys.cellsToComplete, value: cellsToComplete }],
      pages: [],
      summary: { ...commonSummary, cellsToComplete: cellsToComplete.cellKeys.length },
    };
  }

  const results = buildResults({
    manifest,
    runs,
    cellStatistics,
    thresholds,
    currentSetting,
    departureEffects,
    exposure,
    configuration,
  });
  return {
    files: [preliminaryChecksFile, { key: analysisKeys.results, value: results }],
    pages: [
      {
        key: analysisKeys.resultsPage,
        html: renderResultsHtml(buildResultsPageData({ results, preliminaryChecks, generatedAt })),
      },
    ],
    summary: {
      ...commonSummary,
      settingsHoldingZero: results.settings.filter((setting) => setting.heldRange !== null).length,
      retained: results.retained,
    },
  };
}
