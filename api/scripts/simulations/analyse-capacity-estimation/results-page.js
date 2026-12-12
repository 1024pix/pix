import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { DECISIVE_HYPOTHESES, estimateCellPassationsToDecide } from './cell-statistics.js';
import { DEPARTURE_CURVE_CAPACITIES, toDepartureGroupKey } from './departure-effect.js';
import { SLOPE_QUESTIONS } from './features.js';
import { combineRequiredPassations } from './required-passations.js';
import { RULES_VERSION } from './thresholds.js';

export const HYPOTHESES = Object.freeze(['H1.1', 'H1.2', 'H1.3', 'H1.4', 'H1.5']);
export const INFORMATIVE_HYPOTHESES = Object.freeze(['H1.4', 'H1.5']);

const CAPACITY_EPSILON = 1e-9;

export function formatPercent(share) {
  return `${(share * 100).toLocaleString('fr-FR')} %`;
}

export function formatNumber(value) {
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
      indicator:
        'I4. Effet du départ : écart max − min des biais entre départs, à θ et variationPercent donnés, sur les passations appariées (même graine)',
      criterion: `≤ ${formatNumber(thresholds.departureSpread)} pour chaque θ`,
      validation: `Lecture des courbes ; IC à ${confidence} (Student) de la différence appariée entre les départs extrêmes ; signalée si l’écart dépasse ${formatNumber(thresholds.departureSpread)} sur un θ de la bande de validité`,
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

function describeSlopeZoneEdge(thresholds) {
  const slopeAtEdge = thresholds.slopeMaxStartDistance / SLOPE_QUESTIONS;
  const edge = `Zone stricte : à un écart de ${formatNumber(thresholds.slopeMaxStartDistance)} pile, I5 ≥ ${formatNumber(slopeAtEdge)} forcément`;
  return slopeAtEdge >= thresholds.slope
    ? `${edge}, donc échec certain avec c = ${formatNumber(thresholds.slope)}.`
    : `${edge}.`;
}

/**
 * Indicators of family 1, as described in the family sheet (section 5), with the thresholds actually used.
 * @param {object} thresholds
 * @returns {{ id: string, name: string, hypothesis: string, computation: string, details: string[] }[]}
 */
export function buildIndicatorDefinitions(thresholds) {
  const confidence = formatPercent(thresholds.confidence);
  return [
    {
      id: 'I1',
      name: 'Biais',
      hypothesis: 'H1.1',
      computation: `Moyenne de θ̂ − θ, avec son intervalle de confiance à ${confidence}.`,
      details: [],
    },
    {
      id: 'I2',
      name: 'Erreur',
      hypothesis: 'H1.2',
      computation: `Part des passations avec |θ̂ − θ| < ${formatNumber(thresholds.precisionError)}.`,
      details: ['En complément : écart-type de θ̂ et EQM (= biais² + variance), pour savoir d’où vient l’erreur.'],
    },
    {
      id: 'I3',
      name: 'Calibration de errorRate',
      hypothesis: 'H1.3',
      computation: `Part des passations où θ réel est dans θ̂ ± ${formatNumber(thresholds.coverageMultiplier)} × errorRate.`,
      details: [
        'En complément : rapport entre l’errorRate moyen et l’écart-type observé de θ̂ (idéal : 1).',
        'Sert à régler earlyStopConfidence en famille 3.',
      ],
    },
    {
      id: 'I4',
      name: 'Effet du départ',
      hypothesis: 'H1.4',
      computation:
        'Écart maximal, entre les capacités de départ, des θ̂ moyens (à θ et variationPercent donnés), sur les passations appariées (mêmes candidats à chaque départ).',
      details: [`Avec l’IC à ${confidence} de la différence appariée entre les départs extrêmes.`],
    },
    {
      id: 'I5',
      name: `Pente sur les ${SLOPE_QUESTIONS} premières questions`,
      hypothesis: 'H1.5',
      computation: `Pente à la question t : Δₜ = |θ̂ₜ − θ̂ₜ₋₁|, avec θ̂₀ = capacité de départ ; I5 = moyenne des Δₜ pour t de 1 à ${SLOPE_QUESTIONS}, puis moyenne sur les passations de la cellule.`,
      details: [
        `H1.5 réussie si la borne haute de l’IC à ${confidence} de I5 est < ${formatNumber(thresholds.slope)} (c).`,
        `Pourquoi une zone : I5 ≥ |θ̂${SLOPE_QUESTIONS} − départ| / ${SLOPE_QUESTIONS} ; si θ̂ a rejoint θ, I5 ≥ |θ − départ| / ${SLOPE_QUESTIONS}. Loin du départ, H1.5 est intenable par construction.`,
        `Zone de test : H1.5 n’est jugée que sur les cellules où |θ − départ| < ${formatNumber(thresholds.slopeMaxStartDistance)} ; ailleurs, I5 est calculé et tracé, sans verdict.`,
        describeSlopeZoneEdge(thresholds),
        'Aucune simulation de plus : la zone est un filtre de l’analyse, la capacité étant enregistrée après chaque réponse.',
        'À lire avec I1 : avec le capage, la pente peut être faible parce que θ̂ est freiné, pas parce qu’il est stable.',
      ],
    },
  ];
}

/**
 * Cells of `resultats.json`, flattened for the charts (cell parameters at the top level), with the H1.4 verdict:
 * spread of the biases between departures, at the same θ and other settings.
 * @param {object[]} cellStatistics - `cells` of `resultats.json`
 * @param {{ groupKey: string, spread: number|null, withinThreshold: boolean|null }[]} departureEffects
 *   `departureEffects` of `resultats.json` (`departureSpreads` for results computed before the paired comparison)
 * @returns {object[]}
 */
export function toPageCells(cellStatistics, departureEffects, thresholds = null) {
  const effectByGroupKey = new Map(departureEffects.map((effect) => [effect.groupKey, effect]));
  return cellStatistics.map(({ cell, verdicts, ...statistics }) => {
    const departureEffect = effectByGroupKey.get(toDepartureGroupKey(cell));
    // results computed before the estimate: recomputed from the rounded statistics of the file
    const passationsToDecide =
      statistics.passationsToDecide ??
      (thresholds === null ? {} : estimateCellPassationsToDecide(statistics, thresholds));
    return {
      ...statistics,
      ...cell,
      passationsToDecide,
      passationsToConclude: combineRequiredPassations(Object.values(passationsToDecide)),
      departureSpread: departureEffect?.spread ?? null,
      verdicts: { ...verdicts, 'H1.4': departureEffect?.withinThreshold ?? null },
    };
  });
}

/**
 * Departure effects with the cell parameters they share (θ, variationPercent…), for the I4 charts:
 * spread with the interval of the paired differences, and mean error of each start for a few θ.
 * Results computed before the paired comparison have neither interval nor mean errors by start.
 * @param {object[]} departureEffects - see `toPageCells`
 * @param {object[]} cellStatistics - `cells` of `resultats.json`
 * @returns {{ spreads: object[], curve: object[] }}
 */
export function toPageDepartureEffects(departureEffects, cellStatistics) {
  const cellByGroupKey = new Map(cellStatistics.map(({ cell }) => [toDepartureGroupKey(cell), cell]));
  const effects = departureEffects
    .filter((effect) => effect.spread !== null && cellByGroupKey.has(effect.groupKey))
    .map((effect) => ({ effect, cell: cellByGroupKey.get(effect.groupKey) }));
  return {
    spreads: effects.map(({ effect, cell }) => ({
      capacity: cell.capacity,
      variationPercent: cell.variationPercent,
      spread: effect.spread,
      spreadLow: effect.spreadInterval?.[0] ?? null,
      spreadHigh: effect.spreadInterval?.[1] ?? null,
      highestStart: effect.highestStart ?? null,
      lowestStart: effect.lowestStart ?? null,
      numberOfPairs: effect.numberOfPairs ?? null,
    })),
    curve: effects
      .filter(({ cell }) => DEPARTURE_CURVE_CAPACITIES.includes(cell.capacity))
      .flatMap(({ effect, cell }) =>
        (effect.meanErrors ?? []).map((start) => ({
          capacity: cell.capacity,
          variationPercent: cell.variationPercent,
          initialCapacity: start.initialCapacity,
          meanError: start.meanError,
        })),
      ),
  };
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

/**
 * Failed cells still undecided, with the passations each one would need to conclude (estimated on its results), the
 * fewest first; those out of reach (beyond 50 000) last.
 * @param {object[]} pageCells - see `toPageCells`
 * @returns {{ initialCapacity: number, variationPercent: number, capacity: number, n: number, failedHypotheses: string[], passationsToConclude: number|null }[]}
 */
export function listPassationsToConclude(pageCells) {
  return findUndecidedFailures(pageCells)
    .map(({ initialCapacity, variationPercent, capacity, n, failedHypotheses, passationsToConclude }) => ({
      initialCapacity,
      variationPercent,
      capacity,
      n,
      failedHypotheses,
      passationsToConclude,
    }))
    .toSorted(
      (first, second) =>
        (first.passationsToConclude ?? Infinity) - (second.passationsToConclude ?? Infinity) ||
        first.initialCapacity - second.initialCapacity ||
        first.capacity - second.capacity,
    );
}

function summarizeUndecidedFailures(pageCells) {
  const undecidedFailures = findUndecidedFailures(pageCells);
  const byHypotheses = Map.groupBy(undecidedFailures, (cell) => cell.failedHypotheses.join(' + '));
  return {
    cellCount: undecidedFailures.length,
    passationsToConclude: listPassationsToConclude(pageCells),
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
  targetProfileId: 'Profil cible',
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

/**
 * Results computed with other analysis rules than the current ones (page re-rendered from an older analysis):
 * their verdicts are not recomputed, while the page texts describe the current rules.
 * @param {string|undefined} rulesVersion - `rulesVersion` of `resultats.json`, missing before it was recorded
 * @param {string} currentRulesVersion
 * @returns {{ rulesVersion: string|null, currentRulesVersion: string }|null} null when the rules are the current ones
 */
export function findOutdatedRules(rulesVersion, currentRulesVersion) {
  return rulesVersion === currentRulesVersion ? null : { rulesVersion: rulesVersion ?? null, currentRulesVersion };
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
 * @param {string} [params.currentRulesVersion] - version of the analysis rules of this code
 * @returns {object}
 */
export function buildResultsPageData({ results, preliminaryChecks, generatedAt, currentRulesVersion = RULES_VERSION }) {
  const departureEffects = results.departureEffects ?? results.departureSpreads ?? [];
  const cells = toPageCells(results.cells, departureEffects, results.thresholds);
  const passationCounts = cells.map((cell) => cell.n);
  return {
    analysisId: results.analysisId,
    simulationIds: [...results.simulationIds],
    reusedSimulationIds: [...(results.reusedSimulationIds ?? [])],
    planName: results.planName,
    planHash: results.planHash,
    planKeys: [...(results.planKeys ?? [])],
    versionId: results.versionId,
    generatedAt,
    outdatedRules: findOutdatedRules(results.rulesVersion, currentRulesVersion),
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
    indicators: buildIndicatorDefinitions(results.thresholds),
    summaryByFailureCount: summarizeByFailureCount(cells),
    undecidedFailures: summarizeUndecidedFailures(cells),
    retained: {
      key: results.retained.settingKey,
      ruleStep: results.retained.ruleStep,
      reason: results.retained.reason,
    },
    settings: results.settings.map(toPageSetting),
    departureEffects: toPageDepartureEffects(departureEffects, results.cells),
    preliminaryChecks,
    configuration: toPageConfiguration(results.configuration),
    exposure: toPageExposure(results.exposure),
    cells,
  };
}
