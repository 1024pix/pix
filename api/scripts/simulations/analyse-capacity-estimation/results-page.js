import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { DECISIVE_HYPOTHESES } from './cell-statistics.js';
import { SLOPE_QUESTIONS } from './features.js';

export const HYPOTHESES = Object.freeze(['H1.1', 'H1.2', 'H1.3', 'H1.4', 'H1.5']);
export const INFORMATIVE_HYPOTHESES = Object.freeze(['H1.4', 'H1.5']);

const CAPACITY_EPSILON = 1e-9;

function formatPercent(share) {
  return `${(share * 100).toLocaleString('fr-FR')} %`;
}

function formatNumber(value) {
  return value.toLocaleString('fr-FR');
}

/**
 * Hypotheses of family 1, as stated in the family sheet, with the thresholds actually used.
 * @param {object} thresholds
 * @returns {{ id: string, statement: string, indicator: string, criterion: string, validation: string, role: string }[]}
 */
export function buildHypothesisDefinitions(thresholds) {
  const confidence = formatPercent(thresholds.confidence);
  return [
    {
      id: 'H1.1',
      statement: 'θ̂ est sans biais sur toute la grille',
      indicator: 'I1. Biais : moyenne de θ̂ − θ',
      criterion: `|biais| ≤ ${formatNumber(thresholds.bias)} pour chaque θ`,
      validation: `IC à ${confidence} du biais (Student) inclus dans [−${formatNumber(thresholds.bias)} ; ${formatNumber(thresholds.bias)}]`,
      role: 'décisive',
    },
    {
      id: 'H1.2',
      statement: 'θ̂ est assez précis',
      indicator: `I2. Erreur : part des passations avec |θ̂ − θ| < ${formatNumber(thresholds.precisionError)}`,
      criterion: `≥ ${formatPercent(thresholds.precisionShare)} pour chaque θ`,
      validation: `Borne basse unilatérale à ${confidence} (Clopper-Pearson) ≥ ${formatPercent(thresholds.precisionShare)}`,
      role: 'décisive',
    },
    {
      id: 'H1.3',
      statement: 'errorRate décrit correctement l’incertitude de θ̂',
      indicator: `I3. Calibration : part des passations où θ est dans θ̂ ± ${formatNumber(thresholds.coverageMultiplier)} × errorRate`,
      criterion: `entre ${formatPercent(thresholds.coverage[0])} et ${formatPercent(thresholds.coverage[1])} pour chaque θ`,
      validation: `IC à ${confidence} (Clopper-Pearson) non entièrement hors de [${formatPercent(thresholds.coverage[0])} ; ${formatPercent(thresholds.coverage[1])}]`,
      role: 'décisive',
    },
    {
      id: 'H1.4',
      statement: 'θ̂ final ne dépend pas de la capacité de départ',
      indicator: 'I4. Effet du départ : écart max − min des biais entre départs, à θ et variationPercent donnés',
      criterion: `≤ ${formatNumber(thresholds.departureSpread)} pour chaque θ`,
      validation: 'Empirique : lecture des courbes par départ',
      role: 'informative',
    },
    {
      id: 'H1.5',
      statement: `La pente de θ̂, en moyenne sur les ${SLOPE_QUESTIONS} premières questions, est inférieure à c`,
      indicator: `I5. Pente initiale : moyenne des |θ̂ₜ − θ̂ₜ₋₁| pour t de 1 à ${SLOPE_QUESTIONS} (θ̂₀ = départ)`,
      criterion: `< ${formatNumber(thresholds.slope)}, seulement si |θ − départ| < ${formatNumber(thresholds.slopeMaxStartDistance)}`,
      validation: `Borne haute de l’IC à ${confidence} (Student) < ${formatNumber(thresholds.slope)}`,
      role: 'informative',
    },
  ];
}

function toDepartureGroupKey(cell) {
  return buildCellKey(Object.fromEntries(Object.entries(cell).filter(([key]) => key !== 'initialCapacity')));
}

/**
 * Cells of `resultats.json`, flattened for the charts (cell parameters at the top level), with the H1.4 verdict:
 * spread of the biases between departures, at the same θ and other settings.
 * @param {object[]} cellStatistics - `cells` of `resultats.json`
 * @param {{ groupKey: string, spread: number, withinThreshold: boolean }[]} departureSpreads
 * @returns {object[]}
 */
export function toPageCells(cellStatistics, departureSpreads) {
  const spreadByGroupKey = new Map(departureSpreads.map((spread) => [spread.groupKey, spread]));
  return cellStatistics.map(({ cell, verdicts, ...statistics }) => {
    const departureSpread = spreadByGroupKey.get(toDepartureGroupKey(cell));
    return {
      ...statistics,
      ...cell,
      departureSpread: departureSpread?.spread ?? null,
      verdicts: { ...verdicts, 'H1.4': departureSpread?.withinThreshold ?? null },
    };
  });
}

/**
 * Departure spreads with the cell parameters they share (θ, variationPercent…), for the I4 chart.
 * @param {object[]} pageCells - see `toPageCells`
 * @returns {object[]}
 */
export function toPageDepartureSpreads(pageCells) {
  const cellsByGroupKey = Map.groupBy(
    pageCells.filter((cell) => cell.departureSpread !== null),
    (cell) => toDepartureGroupKey({ capacity: cell.capacity, variationPercent: cell.variationPercent }),
  );
  return [...cellsByGroupKey.values()].map(([cell]) => ({
    capacity: cell.capacity,
    variationPercent: cell.variationPercent,
    spread: cell.departureSpread,
  }));
}

function judgedHypotheses(cell) {
  return HYPOTHESES.filter(
    (hypothesis) => cell.verdicts[hypothesis] !== null && cell.verdicts[hypothesis] !== undefined,
  );
}

function failedHypothesesOf(cell) {
  return judgedHypotheses(cell).filter((hypothesis) => !cell.verdicts[hypothesis]);
}

function toSettingKey(cell) {
  return buildCellKey({ initialCapacity: cell.initialCapacity, variationPercent: cell.variationPercent });
}

/**
 * Sorted capacities as compact ranges, e.g. [-7, -6.5, -6, 1] with step 0.5 → [[-7, -6], [1, 1]].
 * @param {number[]} capacities
 * @param {number} step
 * @returns {[number, number][]}
 */
export function toCapacityRanges(capacities, step) {
  return capacities
    .toSorted((first, second) => first - second)
    .reduce((ranges, capacity) => {
      const lastRange = ranges.at(-1);
      return lastRange && Math.abs(capacity - lastRange[1] - step) < CAPACITY_EPSILON
        ? [...ranges.slice(0, -1), [lastRange[0], capacity]]
        : [...ranges, [capacity, capacity]];
    }, []);
}

/**
 * Smallest gap between two distinct capacities of the grid (0.5 for family 1).
 * @param {number[]} capacities
 * @returns {number}
 */
export function findCapacityStep(capacities) {
  const sortedCapacities = [...new Set(capacities)].toSorted((first, second) => first - second);
  const gaps = sortedCapacities.slice(1).map((capacity, index) => capacity - sortedCapacities[index]);
  return gaps.length === 0 ? 1 : Math.min(...gaps);
}

/**
 * Cells grouped by number of failed hypotheses (0 = all judged hypotheses passed), then by combination of
 * failed hypotheses and by setting, with the capacities as ranges.
 * @param {object[]} pageCells - see `toPageCells`
 * @returns {object[]}
 */
export function summarizeByFailureCount(pageCells) {
  const capacityStep = findCapacityStep(pageCells.map((cell) => cell.capacity));
  const cellsByFailureCount = Map.groupBy(pageCells, (cell) => failedHypothesesOf(cell).length);
  return [...cellsByFailureCount.entries()]
    .toSorted(([firstCount], [secondCount]) => firstCount - secondCount)
    .map(([failureCount, cells]) => ({
      failureCount,
      cellCount: cells.length,
      groups: [...Map.groupBy(cells, (cell) => failedHypothesesOf(cell).join('+')).values()]
        .map((groupCells) => ({
          failedHypotheses: failedHypothesesOf(groupCells[0]),
          cellCount: groupCells.length,
          settings: [...Map.groupBy(groupCells, toSettingKey).values()].map((settingCells) => ({
            initialCapacity: settingCells[0].initialCapacity,
            variationPercent: settingCells[0].variationPercent,
            cellCount: settingCells.length,
            capacityRanges: toCapacityRanges(
              settingCells.map((cell) => cell.capacity),
              capacityStep,
            ),
          })),
        }))
        .toSorted((first, second) => second.cellCount - first.cellCount),
    }));
}

/**
 * Failed cells whose every failed decisive hypothesis is still undecided (its interval contains the threshold):
 * more passations could change their verdict.
 * @param {object[]} pageCells - see `toPageCells`
 * @returns {object[]}
 */
export function findUndecidedFailures(pageCells) {
  return pageCells.filter(
    (cell) =>
      !cell.passed && cell.failedHypotheses.every((hypothesis) => cell.undecidedHypotheses.includes(hypothesis)),
  );
}

function summarizeUndecidedFailures(pageCells) {
  const undecidedFailures = findUndecidedFailures(pageCells);
  const byHypotheses = Map.groupBy(undecidedFailures, (cell) => cell.failedHypotheses.join(' + '));
  return {
    cellCount: undecidedFailures.length,
    failedCellCount: pageCells.filter((cell) => !cell.passed).length,
    byHypotheses: [...byHypotheses.entries()]
      .map(([hypotheses, cells]) => ({ hypotheses, cellCount: cells.length }))
      .toSorted((first, second) => second.cellCount - first.cellCount),
  };
}

/**
 * Exposure of `resultats.json` flattened for the page: cell parameters at the top level; competences labelled
 * by their index (1.1, 1.2…), in ascending order.
 * @param {{ competences: { competenceId: string, label: string }[], settings: object[], cells: object[] }|null|undefined} exposure
 * @returns {object|null} null for results computed before the exposure existed
 */
export function toPageExposure(exposure) {
  if (!exposure) {
    return null;
  }
  return {
    competences: exposure.competences.map(({ competenceId, label }) => ({ competenceId, label })),
    settings: exposure.settings.map(({ settingKey, setting, distinctChallenges }) => ({
      key: settingKey,
      ...setting,
      distinctChallenges,
    })),
    cells: exposure.cells.map(({ cell, ...cellExposure }) => ({ ...cellExposure, ...cell })),
  };
}

// fixed settings shown first, in this order; the others follow in alphabetical order
const LEADING_FIXED_SETTINGS = Object.freeze(['maximumAssessmentLength', 'enablePassageByAllCompetences']);

const SETTING_LABELS = Object.freeze({
  maximumAssessmentLength: 'Longueur du test (questions)',
  enablePassageByAllCompetences: 'Passage par toutes les compétences',
  challengesBetweenSameCompetence: 'Questions entre deux questions d’une même compétence',
  limitToOneQuestionPerTube: 'Une seule question par sujet',
  defaultProbabilityToPickChallenge: 'Probabilité de prendre la meilleure question (%)',
  defaultCandidateCapacity: 'Capacité de départ',
  variationPercent: 'Variation maximale de la capacité (variationPercent)',
  earlyStopConsecutiveFailures: 'Arrêt anticipé : échecs consécutifs',
  earlyStopMinimumLength: 'Arrêt anticipé : longueur minimale',
  earlyStopCapacityThreshold: 'Arrêt anticipé : seuil de capacité',
  earlyStopConfidence: 'Arrêt anticipé : confiance',
  questionNumberToPickFromSkillList: 'Questions imposées depuis une liste d’acquis',
  initialCapacity: 'Capacité de départ',
  capacity: 'Capacité réelle simulée (θ)',
  locale: 'Langue',
  accessibilityAdjustmentNeeded: 'Questions accessibles seulement',
});

function formatSettingValue(value) {
  if (value === null || value === undefined) {
    return 'non utilisé';
  }
  if (typeof value === 'boolean') {
    return value ? 'oui' : 'non';
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? 'aucune' : value.join(', ');
  }
  return typeof value === 'number' ? value.toLocaleString('fr-FR') : String(value);
}

function formatGridValues(gridValues) {
  if (Array.isArray(gridValues)) {
    return { text: gridValues.map(formatSettingValue).join(' ; '), count: gridValues.length };
  }
  const { from, to, step } = gridValues;
  const count = Math.floor((to - from) / step + CAPACITY_EPSILON) + 1;
  return {
    text: `de ${formatSettingValue(from)} à ${formatSettingValue(to)}, pas de ${formatSettingValue(step)}`,
    count,
  };
}

function byLeadingThenName([firstName], [secondName]) {
  const rank = (name) => (LEADING_FIXED_SETTINGS.includes(name) ? LEADING_FIXED_SETTINGS.indexOf(name) : Infinity);
  return rank(firstName) - rank(secondName) || firstName.localeCompare(secondName);
}

/**
 * Fixed and varying parameters of the run, labelled for the summary tab.
 * @param {{ locale: string, accessibilityAdjustmentNeeded: boolean, fixed: object, grid: object }|null|undefined} configuration
 * @returns {{ fixed: object[], varying: object[], numberOfCells: number }|null} null when the configuration is unknown
 */
export function toPageConfiguration(configuration) {
  if (!configuration) {
    return null;
  }
  const fixedSettings = Object.entries(configuration.fixed)
    .toSorted(byLeadingThenName)
    .map(([name, value]) => ({ name, label: SETTING_LABELS[name] ?? name, value: formatSettingValue(value) }));
  const runSettings = [
    { name: 'locale', label: SETTING_LABELS.locale, value: formatSettingValue(configuration.locale) },
    {
      name: 'accessibilityAdjustmentNeeded',
      label: SETTING_LABELS.accessibilityAdjustmentNeeded,
      value: formatSettingValue(configuration.accessibilityAdjustmentNeeded),
    },
  ];
  const varying = Object.entries(configuration.grid).map(([name, gridValues]) => ({
    name,
    label: SETTING_LABELS[name] ?? name,
    ...formatGridValues(gridValues),
  }));
  return {
    fixed: [...fixedSettings, ...runSettings],
    varying,
    numberOfCells: varying.reduce((product, parameter) => product * parameter.count, 1),
  };
}

function toPageSetting(settingSummary) {
  const { settingKey, setting, ...summary } = settingSummary;
  return { key: settingKey, ...setting, ...summary };
}

/**
 * Everything the results page shows, computed from `resultats.json` and `controles-prealables.json`.
 * @param {object} params
 * @param {object} params.results - content of `resultats.json`
 * @param {object|null} params.preliminaryChecks - content of `controles-prealables.json`, null when missing
 * @param {string} params.generatedAt - ISO date
 * @returns {object}
 */
export function buildResultsPageData({ results, preliminaryChecks, generatedAt }) {
  const cells = toPageCells(results.cells, results.departureSpreads);
  const passationCounts = cells.map((cell) => cell.n);
  return {
    analysisId: results.analysisId,
    simulationIds: [...results.simulationIds],
    planName: results.planName,
    planHash: results.planHash,
    planKeys: [...(results.planKeys ?? [])],
    versionId: results.versionId,
    generatedAt,
    thresholds: results.thresholds,
    slopeQuestions: SLOPE_QUESTIONS,
    passationsPerCell: { minimum: Math.min(...passationCounts), maximum: Math.max(...passationCounts) },
    capacityDomain: [Math.min(...cells.map((cell) => cell.capacity)), Math.max(...cells.map((cell) => cell.capacity))],
    hypotheses: {
      all: HYPOTHESES,
      decisive: DECISIVE_HYPOTHESES,
      informative: INFORMATIVE_HYPOTHESES,
      definitions: buildHypothesisDefinitions(results.thresholds),
    },
    summaryByFailureCount: summarizeByFailureCount(cells),
    undecidedFailures: summarizeUndecidedFailures(cells),
    retained: {
      key: results.retained.settingKey,
      ruleStep: results.retained.ruleStep,
      reason: results.retained.reason,
    },
    settings: results.settings.map(toPageSetting),
    departureSpreads: toPageDepartureSpreads(cells),
    preliminaryChecks,
    configuration: toPageConfiguration(results.configuration),
    exposure: toPageExposure(results.exposure),
    cells,
  };
}
