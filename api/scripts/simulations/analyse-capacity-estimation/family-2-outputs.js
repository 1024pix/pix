import { buildAnalysisKeys } from './analysis-run.js';
import { buildCellsToComplete } from './decisions.js';
import { renderFamily2ResultsHtml } from './family-2-results-html.js';
import { summarizeTargetProfileCells } from './imposed-positions-statistics.js';
import { toReferenceCellKey } from './pairing.js';
import { findReferenceValidityRange } from './reference-passations.js';
import { ANALYSIS_STAGE } from './stage-outputs.js';
import { round } from './statistics.js';
import { FAMILY_2_RULES_VERSION } from './thresholds.js';

function roundInterval(interval) {
  return interval === null ? null : interval.map((bound) => round(bound));
}

function roundErrorSummary({ n, bias, precisionShare, coverage }) {
  return { n, bias: round(bias), precisionShare: round(precisionShare), coverage: round(coverage) };
}

/**
 * Statistics of a family 2 cell rounded for the output files; verdicts were taken on the exact values.
 * @param {object} cellStatistics - see `summarizeImposedPositionsCell`
 * @returns {object}
 */
export function roundImposedPositionsCell(cellStatistics) {
  return {
    ...cellStatistics,
    servedShare: round(cellStatistics.servedShare),
    servedByPosition: cellStatistics.servedByPosition.map((served) => ({
      ...served,
      servedShare: round(served.servedShare),
    })),
    meanImposedDifficulty: round(cellStatistics.meanImposedDifficulty),
    meanCost: round(cellStatistics.meanCost),
    costInterval: roundInterval(cellStatistics.costInterval),
    coverage: round(cellStatistics.coverage),
    coverageInterval: roundInterval(cellStatistics.coverageInterval),
    profileSkillsSeen: {
      mean: round(cellStatistics.profileSkillsSeen.mean),
      median: round(cellStatistics.profileSkillsSeen.median),
      q10: round(cellStatistics.profileSkillsSeen.q10),
      q90: round(cellStatistics.profileSkillsSeen.q90),
    },
    family2: roundErrorSummary(cellStatistics.family2),
    family1: roundErrorSummary(cellStatistics.family1),
  };
}

/**
 * Pairing check (analysis plan of family 2, section 2): every passation has its family 1 twin, with the same seed.
 * @param {object[]} cellStatistics
 * @returns {{ numberOfPairs: number, unpairedPassations: number, seedMismatches: number, cellKeysWithAnomaly: string[] }}
 */
export function summarizePairing(cellStatistics) {
  const sumPairingCounts = (countOfPairing) =>
    cellStatistics.reduce((total, cell) => total + countOfPairing(cell.pairing), 0);
  return {
    numberOfPairs: sumPairingCounts((pairing) => pairing.numberOfPairs),
    unpairedPassations: sumPairingCounts((pairing) => pairing.unpairedIndexes.length),
    seedMismatches: sumPairingCounts((pairing) => pairing.seedMismatchIndexes.length),
    cellKeysWithAnomaly: cellStatistics
      .filter(({ pairing }) => pairing.unpairedIndexes.length + pairing.seedMismatchIndexes.length > 0)
      .map(({ cellKey }) => cellKey),
  };
}

/**
 * `cellules-famille-1-a-completer.json`: family 1 twins of the undecided family 2 cells, still below the number of
 * passations family 2 will reach; read by the family 1 complement (format of `cellules-a-completer.json`: `{ cellKeys }`).
 * @param {object} params
 * @param {object[]} params.cellStatistics - family 2 cells
 * @param {Map<string, number>} params.referenceCountsByCellKey - number of family 1 passations of each twin cell
 * @param {number} params.targetCount - passations of a completed cell (second round)
 * @returns {{ targetCount: number, cellKeys: string[], cells: { cellKey: string, numberOfPassations: number }[] }}
 */
export function buildReferenceCellsToComplete({ cellStatistics, referenceCountsByCellKey, targetCount }) {
  const referenceCellKeys = [
    ...new Set(
      cellStatistics.filter((cell) => cell.undecidedHypotheses.length > 0).map((cell) => toReferenceCellKey(cell.cell)),
    ),
  ];
  const cells = referenceCellKeys.map((cellKey) => ({
    cellKey,
    numberOfPassations: referenceCountsByCellKey.get(cellKey) ?? 0,
  }));
  return {
    targetCount,
    cellKeys: cells.filter(({ numberOfPassations }) => numberOfPassations < targetCount).map(({ cellKey }) => cellKey),
    cells,
  };
}

function compareSettings(first, second) {
  return first.initialCapacity - second.initialCapacity || first.variationPercent - second.variationPercent;
}

/**
 * Cells of one profile grouped by setting (start, `variationPercent`), settings in increasing order: each group is
 * judged on the validity range of family 1 for its own setting.
 * @param {object[]} cellsOfProfile - cells of one target profile
 * @returns {object[][]}
 */
export function groupCellsBySetting(cellsOfProfile) {
  const cellsBySettingKey = Map.groupBy(
    cellsOfProfile,
    ({ cell }) => `${cell.initialCapacity}|${cell.variationPercent}`,
  );
  return [...cellsBySettingKey.values()].toSorted((first, second) => compareSettings(first[0].cell, second[0].cell));
}

/**
 * Content of `resultats.json` of the family 2 final analysis (analysis plan of family 2, section 6).
 * @param {object} params
 * @param {object} params.manifest - manifest of the analysis run
 * @param {{ planName: string, planHash: string, versionId: number }} params.runs
 * @param {{ targetProfiles: { id: string, skillIds: string[] }[] }} params.plan
 * @param {object} params.configuration - see `buildSimulationConfiguration`
 * @param {object} params.thresholds
 * @param {object[]} params.cellStatistics - exact statistics, rounded here for the file
 * @param {{ settings?: object[] }} params.referenceResults - `resultats.json` of family 1: validity range of each setting
 * @returns {object} one decision per profile and setting in `profiles`
 */
export function buildFamily2Results({
  manifest,
  runs,
  plan,
  configuration,
  thresholds,
  cellStatistics,
  referenceResults,
}) {
  const cellsByProfileId = Map.groupBy(cellStatistics, (cell) => cell.cell.targetProfileId);
  return {
    analysisId: manifest.analysisId,
    rulesVersion: FAMILY_2_RULES_VERSION,
    family: 'famille-2',
    simulationIds: [...manifest.links.simulationIds],
    referenceAnalysisId: manifest.links.referenceAnalysisId,
    referenceSimulationIds: [...(manifest.links.referenceSimulationIds ?? [])],
    planName: runs.planName,
    planHash: runs.planHash,
    versionId: runs.versionId,
    configuration,
    thresholds,
    positions: configuration.fixed.questionNumberToPickFromSkillList ?? [],
    profiles: plan.targetProfiles
      .filter(({ id }) => cellsByProfileId.has(id))
      .flatMap(({ id, skillIds }) =>
        groupCellsBySetting(cellsByProfileId.get(id)).map((cellsOfSetting) => ({
          ...summarizeTargetProfileCells(
            cellsOfSetting,
            findReferenceValidityRange({ referenceResults, setting: cellsOfSetting[0].cell }),
          ),
          numberOfSkills: skillIds.length,
        })),
      ),
    cells: cellStatistics.map(roundImposedPositionsCell),
  };
}

/**
 * Files deposited by a family 2 analysis, and the summary of its manifest:
 * - both stages: `controles-prealables.json` (with the pairing check);
 * - intermediate: `cellules-a-completer.json` (family 2 cells undecided on H2.2) and `cellules-famille-1-a-completer.json`;
 * - final: `resultats.json` and its page `rapport.html`.
 * @param {object} params
 * @param {string} params.stage
 * @param {object} params.manifest
 * @param {object} params.runs
 * @param {object} params.plan
 * @param {object} params.configuration
 * @param {object} params.preliminaryChecks - see `summarizePreliminaryChecks`
 * @param {object[]} params.cellStatistics - see `summarizeImposedPositionsCell`
 * @param {Map<string, number>} params.referenceCountsByCellKey
 * @param {number} params.referenceTargetCount
 * @param {{ settings?: object[] }} params.referenceResults - `resultats.json` of family 1
 * @param {object} params.thresholds
 * @param {string} params.generatedAt
 * @returns {{ files: { key: string, value: object }[], pages: { key: string, html: string }[], summary: object }}
 */
export function buildFamily2StageOutputs({
  stage,
  manifest,
  runs,
  plan,
  configuration,
  preliminaryChecks,
  cellStatistics,
  referenceCountsByCellKey,
  referenceTargetCount,
  referenceResults,
  thresholds,
  generatedAt,
}) {
  const analysisKeys = buildAnalysisKeys(manifest.analysisId);
  const checks = { ...preliminaryChecks, pairing: summarizePairing(cellStatistics) };
  const checksFile = { key: analysisKeys.preliminaryChecks, value: checks };
  const commonSummary = {
    numberOfPassations: checks.numberOfPassations,
    unpairedPassations: checks.pairing.unpairedPassations + checks.pairing.seedMismatches,
    numberOfCells: cellStatistics.length,
    passedCells: cellStatistics.filter((cell) => cell.passed).length,
  };

  if (stage === ANALYSIS_STAGE.INTERMEDIATE) {
    const cellsToComplete = buildCellsToComplete(cellStatistics);
    const referenceCellsToComplete = buildReferenceCellsToComplete({
      cellStatistics,
      referenceCountsByCellKey,
      targetCount: referenceTargetCount,
    });
    return {
      files: [
        checksFile,
        { key: analysisKeys.cellsToComplete, value: cellsToComplete },
        { key: analysisKeys.referenceCellsToComplete, value: referenceCellsToComplete },
      ],
      pages: [],
      summary: {
        ...commonSummary,
        cellsToComplete: cellsToComplete.cellKeys.length,
        referenceCellsToComplete: referenceCellsToComplete.cellKeys.length,
      },
    };
  }

  const results = buildFamily2Results({
    manifest,
    runs,
    plan,
    configuration,
    thresholds,
    cellStatistics,
    referenceResults,
  });
  return {
    files: [checksFile, { key: analysisKeys.results, value: results }],
    pages: [
      {
        key: analysisKeys.resultsPage,
        html: renderFamily2ResultsHtml({ results, preliminaryChecks: checks, generatedAt }),
      },
    ],
    summary: {
      ...commonSummary,
      profiles: results.profiles.map(({ targetProfileId, setting, acceptable, heldRange, referenceRange }) => ({
        targetProfileId,
        setting,
        acceptable,
        heldRange,
        referenceRange,
      })),
    },
  };
}
