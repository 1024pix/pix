import { buildAnalysisKeys } from './analysis-run.js';
import { buildCellsToComplete } from './decisions.js';
import { buildResults } from './results.js';

export const ANALYSIS_STAGE = Object.freeze({ INTERMEDIATE: 'intermediaire', FINAL: 'finale' });

/**
 * Files deposited by an analysis, and the summary of its manifest:
 * - both stages: `controles-prealables.json`;
 * - intermediate stage: `cellules-a-completer.json` (cells undecided on H1.1 to H1.3, read by the second round);
 * - final stage: `resultats.json`.
 * @param {object} params
 * @param {string} params.stage
 * @param {object} params.manifest - manifest of the analysis run
 * @param {{ planName: string, planHash: string, versionId: number }} params.runs
 * @param {object} params.preliminaryChecks
 * @param {object[]} params.cellStatistics
 * @param {object} params.thresholds
 * @param {object} params.currentSetting
 * @returns {{ files: { key: string, value: object }[], summary: object }}
 */
export function buildStageOutputs({
  stage,
  manifest,
  runs,
  preliminaryChecks,
  cellStatistics,
  thresholds,
  currentSetting,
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
      summary: { ...commonSummary, cellsToComplete: cellsToComplete.cellKeys.length },
    };
  }

  const results = buildResults({ manifest, runs, cellStatistics, thresholds, currentSetting });
  return {
    files: [preliminaryChecksFile, { key: analysisKeys.results, value: results }],
    summary: {
      ...commonSummary,
      acceptableSettings: results.settings.filter((setting) => setting.acceptable).length,
      retained: results.retained,
    },
  };
}
