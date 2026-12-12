import { CHART_DIALOG_HTML, CHARTS_CLIENT_SCRIPT } from './charts-client-html.js';
import { estimatePassationsForMean } from './required-passations.js';
import { STYLE, toEmbeddedJson, VEGA_SCRIPTS } from './results-html.js';
import { findOutdatedRules, formatNumber as formatNumberFr, formatPercent as formatPercentFr } from './results-page.js';
import { formatSetting, renderRunParameterTables } from './simulation-parameters-html.js';
import { FAMILY_2_RULES_VERSION } from './thresholds.js';

const CAUSE_LABELS = Object.freeze({
  'acquis-epuises': 'Acquis du profil épuisés',
  ecart: 'Écart entre compétences',
  autre: 'Autre',
});

// fixed sizes, like the family 1 page: a chart sized on its container cannot be faceted, nor drawn in a hidden tab
const CHART_WIDTH = 640;
const CHART_HEIGHT = 260;

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// same formats as the family 1 page, with a dash for a missing value
function orDash(format) {
  return (value) => (value === null || value === undefined ? '—' : format(value));
}

const formatNumber = orDash(formatNumberFr);
const formatPercent = orDash(formatPercentFr);

function formatInterval(interval, format = formatNumber) {
  return interval === null ? '—' : `[${format(interval[0])} ; ${format(interval[1])}]`;
}

function formatVerdict(verdict) {
  return verdict ? '<span class="ok">oui</span>' : '<span class="ko">non</span>';
}

function formatList(values) {
  return values.map((value) => escapeHtml(formatNumber(value))).join(', ');
}

function renderTable(headers, rows) {
  const head = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('');
  const body = rows.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('\n');
  return `<div class="table-wrapper"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderReading(items) {
  return `<ul class="reading">${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
}

function renderNestedList(items, className = null) {
  const listItems = items.map(
    ({ text, details = [] }) => `<li>${text}${details.length > 0 ? renderNestedList(details) : ''}</li>`,
  );
  return `<ul${className ? ` class="${className}"` : ''}>${listItems.join('')}</ul>`;
}

const HYPOTHESIS_SHORT_NAMES = Object.freeze({
  'H2.1': 'positions servies',
  'H2.2': 'coût sur la précision',
  'H2.3': 'calibration',
});

function formatRange([low, high]) {
  return `θ = ${formatNumber(low)} à ${formatNumber(high)}`;
}

function describeFailures(failures) {
  return failures.map(({ capacity, failedHypotheses }) => ({
    text: `θ = ${formatNumber(capacity)} : ${failedHypotheses
      .map((hypothesis) => `${hypothesis} (${HYPOTHESIS_SHORT_NAMES[hypothesis] ?? hypothesis})`)
      .join(', ')}`,
  }));
}

function describeFailureGroup({ label, failures }) {
  return failures.length === 0
    ? { text: `${label} : toutes les cellules réussissent.` }
    : { text: `${label} : ${failures.length} cellule(s) en échec.`, details: describeFailures(failures) };
}

/**
 * Decision on a profile for one setting, in plain words (family 2 analysis plan, section 4): verdict, then why.
 * @param {{ targetProfileId: string, setting?: { initialCapacity: number, variationPercent: number }, numberOfSkills: number, acceptable: boolean, heldRange: number[]|null,
 *   referenceRange?: number[]|null, failures: { capacity: number, failedHypotheses: string[], insideReferenceRange?: boolean }[] }} profile
 * @returns {{ text: string, details: { text: string, details?: object[] }[] }} HTML items, values escaped
 */
export function describeProfileDecision(profile) {
  const verdict = profile.acceptable ? '<span class="ok">acceptable</span>' : '<span class="ko">non acceptable</span>';
  const text = `<strong>${escapeHtml(profile.targetProfileId)}</strong> (${formatNumber(profile.numberOfSkills)} acquis)${profile.setting ? `, ${formatSetting(profile.setting)}` : ''} : ${verdict}`;
  const heldRange = {
    text: profile.heldRange
      ? `Plage tenue (H2.1, H2.2 et H2.3 réussies, autour de θ = 0) : ${formatRange(profile.heldRange)}.`
      : 'Plage tenue : aucune, la cellule θ = 0 échoue.',
  };
  if (!profile.referenceRange) {
    return {
      text,
      details: [
        {
          text: 'Pas de bande de validité en famille 1 pour ce paramétrage : le profil ne peut pas être jugé acceptable.',
        },
        describeFailureGroup({ label: 'Sur toute la grille', failures: profile.failures }),
        heldRange,
      ],
    };
  }
  return {
    text,
    details: [
      {
        text: `Jugé sur la bande de validité de la famille 1 pour le même paramétrage : ${formatRange(profile.referenceRange)}.`,
      },
      describeFailureGroup({
        label: 'Dans la bande',
        failures: profile.failures.filter(({ insideReferenceRange }) => insideReferenceRange),
      }),
      describeFailureGroup({
        label: 'Hors de la bande (sans effet sur le verdict : la famille 1 n’y tient pas non plus)',
        failures: profile.failures.filter(({ insideReferenceRange }) => !insideReferenceRange),
      }),
      heldRange,
    ],
  };
}

function renderRulesNotice(rulesVersion) {
  const outdatedRules = findOutdatedRules(rulesVersion, FAMILY_2_RULES_VERSION);
  if (!outdatedRules) {
    return '';
  }
  return `<p class="notice">Analyse calculée avec les règles ${outdatedRules.rulesVersion ? `du ${escapeHtml(outdatedRules.rulesVersion)}` : 'antérieures au 2026-12-09'} : ses verdicts ne sont pas recalculés, alors que les textes de cette page décrivent les règles du ${outdatedRules.currentRulesVersion}. Relancer l’analyse finale pour appliquer les règles actuelles.</p>`;
}

function renderKey(title, items, id = null) {
  return `<div class="key"${id ? ` id="key-${id}"` : ''}><strong>${escapeHtml(title)}</strong><ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul></div>`;
}

/**
 * Hypotheses of family 2 as stated in the family sheet, with the thresholds actually used.
 * @param {object} thresholds - FAMILY_2_THRESHOLDS
 * @returns {{ hypothesis: string, statement: string, indicator: string, rule: string, validation: string }[]}
 */
export function buildFamily2HypothesisDefinitions(thresholds) {
  return [
    {
      hypothesis: 'H2.1',
      statement: 'Les positions imposées sont servies par une question du profil',
      indicator: 'I1',
      rule: `${formatPercent(thresholds.servedShare)} des positions atteintes servies par le profil`,
      validation: 'Constat, sans test : une seule position non servie fait échouer la cellule',
    },
    {
      hypothesis: 'H2.2',
      statement: 'Les questions imposées ne dégradent pas la précision de θ̂ par rapport à la famille 1',
      indicator: 'I2',
      rule: `Coût moyen apparié |e| − |e'| inférieur à la marge de ${formatNumber(thresholds.nonInferiorityMargin)}`,
      validation: `Non-infériorité : borne haute de l'IC à ${formatPercent(thresholds.confidence)} (Student, passations appariées) sous la marge ; seule hypothèse qui peut appeler un complément à 500 passations`,
    },
    {
      hypothesis: 'H2.3',
      statement: 'errorRate reste bien calibré',
      indicator: 'I3',
      rule: `Couverture de θ̂ ± ${formatNumber(thresholds.coverageMultiplier)} × errorRate entre ${formatPercent(thresholds.coverage[0])} et ${formatPercent(thresholds.coverage[1])}`,
      validation:
        "IC à 95 % (Clopper-Pearson) qui chevauche la bande ; échec seulement s'il est entièrement hors de la bande (règle de H1.3)",
    },
  ];
}

/**
 * Indicators of family 2, as described in the family sheet.
 * @returns {{ indicator: string, name: string, definition: string, use: string }[]}
 */
export function buildFamily2IndicatorDefinitions() {
  return [
    {
      indicator: 'I1',
      name: 'Positions servies',
      definition:
        "Part des positions imposées atteintes où l'acquis de la question est dans le profil ; détail par position",
      use: 'H2.1',
    },
    {
      indicator: 'I2',
      name: 'Coût sur la précision',
      definition:
        'Moyenne, sur les passations appariées, de |θ̂ − θ| en famille 2 moins |θ̂ − θ| de la même passation en famille 1 (même θ, même numéro, même graine) ; négatif : la famille 2 estime mieux',
      use: 'H2.2',
    },
    {
      indicator: 'I3',
      name: 'Calibration',
      definition:
        'Part des passations où θ réel est dans θ̂ ± 1,96 × errorRate ; famille 1 sur les mêmes passations en regard',
      use: 'H2.3',
    },
    {
      indicator: 'I4',
      name: 'Acquis du profil vus',
      definition:
        'Nombre d’acquis distincts du profil vus dans une passation (positions imposées ou non) : médiane, quantiles 10 % et 90 %',
      use: 'Descriptif',
    },
    {
      indicator: 'I5',
      name: 'Positions non servies, par cause',
      definition:
        'Acquis du profil épuisés (tous déjà vus) ; écart entre compétences (acquis restants dans une compétence des 6 dernières réponses) ; autre',
      use: 'Descriptif, explique les échecs de H2.1',
    },
  ];
}

/**
 * What the analysis covered, for the summary: profiles, settings, capacities, volumes, runs.
 * @param {{ results: object, preliminaryChecks: object }} params
 * @returns {object}
 */
export function summarizeFamily2Run({ results, preliminaryChecks }) {
  const capacities = [...new Set(results.cells.map(({ cell }) => cell.capacity))].toSorted(
    (first, second) => first - second,
  );
  const passationsPerCell = results.cells.map(({ n }) => n);
  return {
    capacities,
    numberOfCells: results.cells.length,
    numberOfPassations: preliminaryChecks.numberOfPassations,
    maximumPassationsPerCell: passationsPerCell.length === 0 ? 0 : Math.max(...passationsPerCell),
    completedCells: results.cells.filter(({ n }) => n > Math.min(...passationsPerCell)).length,
    numberOfPairs: preliminaryChecks.pairing.numberOfPairs,
    settings: {
      initialCapacity: results.configuration?.grid?.initialCapacity ?? [],
      variationPercent: results.configuration?.grid?.variationPercent ?? [],
    },
  };
}

const CAPACITY_AXIS = { field: 'capacity', type: 'quantitative', title: 'θ réel du candidat simulé' };
const SERIES_COLOR = { field: 'series', type: 'nominal', title: 'Profil cible, paramétrage' };
const SETTING_DASH = { field: 'setting', type: 'nominal', title: 'Paramétrage' };
const SETTING_TOOLTIP = { field: 'setting', title: 'Paramétrage' };

function describeCellSeries(cell) {
  const setting = formatSetting(cell);
  return { setting, series: `${cell.targetProfileId}, ${setting}` };
}

function ruleLayer(value, color = '#b42318') {
  return { mark: { type: 'rule', strokeDash: [4, 4], color }, encoding: { y: { datum: value } } };
}

function bandLayer(low, high) {
  return {
    mark: { type: 'rect', opacity: 0.12, color: '#1f7a3d' },
    encoding: { y: { datum: low }, y2: { datum: high } },
  };
}

/**
 * Vega-Lite specifications of the family 2 charts, built from the rounded cells (analysis plan of family 2, section 6),
 * with fixed sizes and without facets.
 * @param {{ cells: object[], thresholds: object }} results
 * @returns {{ id: string, title: string, spec: object }[]}
 */
export function buildFamily2ChartSpecs({ cells, thresholds }) {
  const rows = cells.map((cell) => ({
    capacity: cell.cell.capacity,
    targetProfileId: cell.cell.targetProfileId,
    ...describeCellSeries(cell.cell),
    n: cell.n,
    meanCost: cell.meanCost,
    costLow: cell.costInterval?.[0] ?? null,
    costHigh: cell.costInterval?.[1] ?? null,
    coverage: cell.coverage,
    coverageLow: cell.coverageInterval?.[0] ?? null,
    coverageHigh: cell.coverageInterval?.[1] ?? null,
    family1Coverage: cell.family1.coverage,
    skillsSeen: cell.profileSkillsSeen.median,
    skillsSeenLow: cell.profileSkillsSeen.q10,
    skillsSeenHigh: cell.profileSkillsSeen.q90,
    meanImposedDifficulty: cell.meanImposedDifficulty,
  }));
  const positionRows = cells.flatMap((cell) =>
    cell.servedByPosition.map(({ position, servedShare }) => ({
      capacity: cell.cell.capacity,
      targetProfileId: cell.cell.targetProfileId,
      ...describeCellSeries(cell.cell),
      position: `${position}e question`,
      servedShare,
    })),
  );
  const causeRows = cells.flatMap((cell) =>
    Object.entries(cell.unservedByCause).map(([cause, count]) => ({
      capacity: cell.cell.capacity,
      targetProfileId: cell.cell.targetProfileId,
      ...describeCellSeries(cell.cell),
      cause: CAUSE_LABELS[cause] ?? cause,
      count,
    })),
  );
  const sized = (spec) => ({ width: CHART_WIDTH, height: CHART_HEIGHT, ...spec });
  const intervalLayers = ({ valueField, lowField, highField, title, format }) => [
    {
      mark: 'errorbar',
      encoding: {
        x: CAPACITY_AXIS,
        y: { field: lowField, type: 'quantitative', title, ...(format && { axis: { format } }) },
        y2: { field: highField },
        color: SERIES_COLOR,
      },
    },
    {
      mark: { type: 'line', point: true },
      encoding: {
        x: CAPACITY_AXIS,
        y: { field: valueField, type: 'quantitative' },
        color: SERIES_COLOR,
        tooltip: [
          { field: 'capacity', title: 'θ' },
          SETTING_TOOLTIP,
          { field: 'n', title: 'Passations' },
          { field: valueField, title: 'Valeur' },
          { field: lowField, title: 'IC bas' },
          { field: highField, title: 'IC haut' },
        ],
      },
    },
  ];
  return [
    {
      id: 'chart-served',
      title: 'I1. Positions servies par le profil, par position (H2.1)',
      spec: sized({
        data: { values: positionRows },
        layer: [
          ruleLayer(thresholds.servedShare),
          {
            mark: { type: 'line', point: true },
            encoding: {
              x: CAPACITY_AXIS,
              y: {
                field: 'servedShare',
                type: 'quantitative',
                title: 'Positions servies par le profil (% des passations)',
                scale: { domain: [0, 1] },
                axis: { format: '%' },
              },
              color: { field: 'position', type: 'nominal', title: 'Position imposée (n° de question)' },
              strokeDash: SETTING_DASH,
              tooltip: [
                { field: 'capacity', title: 'θ' },
                SETTING_TOOLTIP,
                { field: 'position', title: 'Position' },
                { field: 'servedShare', title: 'Servies', format: '.1%' },
              ],
            },
          },
        ],
      }),
    },
    {
      id: 'chart-cost',
      title: `I2. Coût apparié |e| − |e'| et son IC (H2.2, marge ${formatNumber(thresholds.nonInferiorityMargin)})`,
      spec: sized({
        data: { values: rows },
        layer: [
          ruleLayer(0, '#5f6672'),
          ruleLayer(thresholds.nonInferiorityMargin),
          ...intervalLayers({
            valueField: 'meanCost',
            lowField: 'costLow',
            highField: 'costHigh',
            title: "Coût |e| − |e'| (écart à θ, en unités de θ)",
          }),
        ],
      }),
    },
    {
      id: 'chart-coverage',
      title: `I3. Couverture de θ̂ ± ${formatNumber(thresholds.coverageMultiplier)} × errorRate et son IC (H2.3) ; famille 1 en pointillés`,
      spec: sized({
        data: { values: rows },
        layer: [
          bandLayer(thresholds.coverage[0], thresholds.coverage[1]),
          {
            mark: { type: 'line', strokeDash: [2, 2], point: { shape: 'triangle' } },
            encoding: {
              x: CAPACITY_AXIS,
              y: { field: 'family1Coverage', type: 'quantitative' },
              color: SERIES_COLOR,
              tooltip: [
                { field: 'capacity', title: 'θ' },
                SETTING_TOOLTIP,
                { field: 'family1Coverage', title: 'Famille 1 (paires)', format: '.1%' },
              ],
            },
          },
          ...intervalLayers({
            valueField: 'coverage',
            lowField: 'coverageLow',
            highField: 'coverageHigh',
            title: 'Couverture (% des passations où θ ∈ θ̂ ± 1,96 × errorRate)',
            format: '%',
          }),
        ],
      }),
    },
    {
      id: 'chart-skills-seen',
      title: 'I4. Acquis du profil vus par passation (médiane, quantiles 10 % et 90 %)',
      spec: sized({
        data: { values: rows },
        layer: intervalLayers({
          valueField: 'skillsSeen',
          lowField: 'skillsSeenLow',
          highField: 'skillsSeenHigh',
          title: 'Acquis du profil vus (par passation)',
        }),
      }),
    },
    {
      id: 'chart-causes',
      title: 'I5. Positions non servies, par cause',
      spec: sized({
        data: { values: causeRows },
        mark: 'bar',
        encoding: {
          x: { ...CAPACITY_AXIS, type: 'ordinal' },
          y: {
            field: 'count',
            type: 'quantitative',
            aggregate: 'sum',
            title: 'Positions imposées non servies (nombre)',
          },
          xOffset: { field: 'setting', type: 'nominal', sort: 'ascending' },
          color: { field: 'cause', type: 'nominal', title: 'Cause de la position non servie' },
          tooltip: [
            { field: 'capacity', title: 'θ' },
            SETTING_TOOLTIP,
            { field: 'cause', title: 'Cause' },
            { field: 'count', aggregate: 'sum', title: 'Positions' },
          ],
        },
      }),
    },
    {
      id: 'chart-difficulty',
      title: 'Difficulté moyenne des questions imposées, comparée à θ (diagonale en pointillés)',
      spec: sized({
        data: { values: rows },
        layer: [
          {
            mark: { type: 'line', strokeDash: [4, 4], color: '#5f6672' },
            encoding: {
              x: CAPACITY_AXIS,
              y: { field: 'capacity', type: 'quantitative', title: 'Difficulté des questions imposées (échelle de θ)' },
            },
          },
          {
            mark: { type: 'line', point: true },
            encoding: {
              x: CAPACITY_AXIS,
              y: { field: 'meanImposedDifficulty', type: 'quantitative' },
              color: SERIES_COLOR,
              tooltip: [
                { field: 'capacity', title: 'θ' },
                SETTING_TOOLTIP,
                { field: 'meanImposedDifficulty', title: 'Difficulté moyenne' },
              ],
            },
          },
        ],
      }),
    },
  ];
}

const CHART_KEYS = Object.freeze({
  'chart-served': [
    'Une courbe par position imposée (4e, 9e, 14e, 19e question) et par paramétrage (trait plein ou pointillé, voir la légende).',
    'Lecture : part des passations où la question posée à cette position vient du profil ; la ligne rouge pointillée (100 %) est le critère de H2.1.',
    'Une courbe sous 100 % : la position n’a pas toujours été servie ; l’onglet Cellules et le graphique I5 disent pourquoi.',
  ],
  'chart-cost': [
    'Point : coût moyen apparié de la cellule ; barre : son IC à 95 %.',
    'Sous 0 (ligne grise) : les positions imposées améliorent l’estimation ; au-dessus de la marge (ligne rouge), H2.2 échoue si la borne haute de l’IC la dépasse.',
    'Une barre qui contient la marge : cellule indécise, complétée à 500 passations (sauf si H2.1 a déjà échoué).',
  ],
  'chart-coverage': [
    'Bande verte : zone visée (90 % à 98 %) ; point et barre : couverture de la famille 2 et son IC.',
    'Triangles en pointillés : couverture de la famille 1 sur les mêmes passations, pour voir ce qu’ajoutent les positions imposées.',
    'H2.3 échoue seulement si la barre est entièrement hors de la bande.',
  ],
  'chart-skills-seen': [
    'Point : médiane du nombre d’acquis du profil vus dans une passation ; barre : du 10e au 90e centile.',
    'Descriptif : montre combien le test parcourt le profil, positions imposées comprises.',
  ],
  'chart-causes': [
    'Nombre de positions imposées non servies, empilé par cause, pour chaque θ ; une barre par paramétrage, côte à côte dans l’ordre des départs (survol : paramétrage).',
    'Écart entre compétences : les acquis restants du profil sont tous dans une compétence des 6 dernières réponses ; acquis épuisés : tous déjà vus.',
    'Aucune barre : toutes les positions ont été servies.',
  ],
  'chart-difficulty': [
    'Difficulté moyenne des questions posées aux positions imposées ; la diagonale grise marque une difficulté égale à θ.',
    'Loin sous la diagonale : le profil impose des questions trop faciles pour le candidat ; loin au-dessus : trop difficiles.',
  ],
});

function renderSummaryTab({ results, preliminaryChecks, hypotheses, indicators, runSummary }) {
  return `<section class="tab-panel" id="tab-summary" role="tabpanel">
${renderRunParameterTables(results.configuration)}

<h2>Ce qui a été fait</h2>
${renderReading([
  'Question : imposer des questions du profil cible à des positions fixes, est-ce que ça marche (positions servies) et qu’est-ce que ça coûte (précision de θ̂ par rapport à la famille 1) ?',
  `Positions imposées : ${formatList(results.positions)} ; profil(s) : ${results.profiles.map(({ targetProfileId, numberOfSkills }) => `${escapeHtml(targetProfileId)} (${formatNumber(numberOfSkills)} acquis)`).join(', ')}.`,
  `Paramétrage : départ ${formatList(runSummary.settings.initialCapacity)}, variationPercent ${formatList(runSummary.settings.variationPercent)} ; version ${escapeHtml(results.versionId)}.`,
  `θ réels : ${runSummary.numberOfCells} cellules, de ${formatNumber(runSummary.capacities[0])} à ${formatNumber(runSummary.capacities.at(-1))}.`,
  `Volume : ${formatNumber(runSummary.numberOfPassations)} passations simulées ; ${runSummary.completedCells} cellule(s) complétée(s) à ${formatNumber(runSummary.maximumPassationsPerCell)} passations (H2.2 indécise au temps 1) ; ${formatNumber(runSummary.numberOfPairs)} paires avec la famille 1.`,
  `Référence : passations de la famille 1 lues dans l’analyse <code>${escapeHtml(results.referenceAnalysisId)}</code>${results.referenceSimulationIds.length > 0 ? `, plus le complément <code>${escapeHtml(results.referenceSimulationIds.join(', '))}</code>` : ''}.`,
])}

<h2>Décision</h2>
${renderNestedList(results.profiles.map(describeProfileDecision), 'reading')}
${renderUndecidedNotice(results)}
${preliminaryChecks.pairing.unpairedPassations + preliminaryChecks.pairing.seedMismatches > 0 ? '<p class="notice">Appariement incomplet : des passations n\'ont pas de jumelle de même graine en famille 1 (voir les contrôles) ; H2.2 ne porte que sur les paires.</p>' : ''}

${renderKey('Comment lire ce rapport', [
  'Une <strong>cellule</strong> = (profil, paramétrage, θ réel) ; une cellule est réussie si H2.1, H2.2 et H2.3 le sont.',
  'Un <strong>profil</strong> est jugé pour chaque paramétrage : acceptable si toutes ses cellules réussissent <strong>sur la bande de validité de la famille 1</strong> pour le même paramétrage (règle du 2026-12-11) ; hors de cette bande, la référence elle-même ne tient pas : les échecs y sont listés, hors verdict.',
  'Sa <strong>plage tenue</strong> est le plus grand intervalle de θ autour de 0 où toutes ses cellules réussissent.',
  'Chaque passation de la famille 2 a sa <strong>jumelle</strong> en famille 1 (même θ, même numéro, même graine) : jusqu’à la 3e question elles sont identiques, puis les positions imposées les font diverger ; le coût se mesure passation par passation.',
  'Au bord haut de l’échelle, la référence (famille 1, même paramétrage) peut déjà ne plus tenir ses propres seuils : comparer avec ses biais et sa couverture (colonnes F1) avant d’attribuer un échec aux positions imposées.',
])}

<h2>Hypothèses testées</h2>
${renderTable(
  ['Hypothèse', 'Énoncé', 'Indicateur', 'Critère', 'Validation'],
  hypotheses.map(({ hypothesis, statement, indicator, rule, validation }) => [
    hypothesis,
    escapeHtml(statement),
    indicator,
    escapeHtml(rule),
    escapeHtml(validation),
  ]),
)}

<h2>Indicateurs</h2>
${renderTable(
  ['Indicateur', 'Nom', 'Définition', 'Sert à'],
  indicators.map(({ indicator, name, definition, use }) => [
    indicator,
    escapeHtml(name),
    escapeHtml(definition),
    escapeHtml(use),
  ]),
)}
</section>`;
}

function renderChecks(preliminaryChecks) {
  const { pairing } = preliminaryChecks;
  return renderTable(
    ['Contrôle', 'Valeur', 'Attendu'],
    [
      ['Passations lues', formatNumber(preliminaryChecks.numberOfPassations), '—'],
      ['Passations courtes', formatPercent(preliminaryChecks.shortPassations.share), '0 %'],
      ["Règle d'écart levée", formatPercent(preliminaryChecks.competenceGap.share), '0 %'],
      ['Paires avec la famille 1', formatNumber(pairing.numberOfPairs), 'toutes les passations'],
      ['Passations sans jumelle', formatNumber(pairing.unpairedPassations), '0'],
      ['Graines différentes', formatNumber(pairing.seedMismatches), '0'],
    ],
  );
}

function renderProfiles(profiles) {
  return renderTable(
    [
      'Profil',
      'Acquis',
      'Paramétrage',
      'Acceptable',
      'Bande de la famille 1 (θ)',
      'Plage tenue (θ)',
      'Échecs (θ : hypothèses)',
    ],
    profiles.map((profile) => [
      escapeHtml(profile.targetProfileId),
      formatNumber(profile.numberOfSkills),
      profile.setting ? escapeHtml(formatSetting(profile.setting)) : '—',
      formatVerdict(profile.acceptable),
      profile.referenceRange
        ? `${formatNumber(profile.referenceRange[0])} à ${formatNumber(profile.referenceRange[1])}`
        : 'aucune',
      profile.heldRange
        ? `${formatNumber(profile.heldRange[0])} à ${formatNumber(profile.heldRange[1])}`
        : 'aucune (θ = 0 échoue)',
      profile.failures.length === 0
        ? '—'
        : profile.failures
            .map(
              ({ capacity, failedHypotheses, insideReferenceRange }) =>
                `${formatNumber(capacity)} : ${failedHypotheses.join(', ')}${insideReferenceRange ? '' : ' (hors bande)'}`,
            )
            .join(' ; '),
    ]),
  );
}

/**
 * Passations a cell would need for its undecided hypotheses (H2.2) to be decided, estimated on its results (mean cost
 * and its spread); recomputed for results analysed before the estimate. Null when nothing is undecided, or beyond 50 000.
 * @param {object} cell - see `summarizeImposedPositionsCell`
 * @param {object} thresholds - FAMILY_2_THRESHOLDS
 * @returns {number|null}
 */
export function findFamily2PassationsToConclude(cell, thresholds) {
  if (!cell.undecidedHypotheses.includes('H2.2')) {
    return null;
  }
  return (
    cell.passationsToDecide?.['H2.2'] ??
    estimatePassationsForMean({
      interval: cell.costInterval,
      threshold: thresholds.nonInferiorityMargin,
      numberOfPassations: cell.pairing.numberOfPairs,
    })
  );
}

/**
 * Failed cells whose every failed hypothesis is still undecided, with the passations they would need to conclude.
 * @param {{ cells: object[], thresholds: object }} results
 * @returns {{ cell: object, passationsToConclude: number|null }[]}
 */
export function listFamily2UndecidedFailures({ cells, thresholds }) {
  return cells
    .filter(
      ({ passed, failedHypotheses, undecidedHypotheses }) =>
        !passed && failedHypotheses.every((hypothesis) => undecidedHypotheses.includes(hypothesis)),
    )
    .map((cell) => ({ cell, passationsToConclude: findFamily2PassationsToConclude(cell, thresholds) }));
}

function formatPassationsToConclude(passationsToConclude) {
  return passationsToConclude === null ? 'plus de 50 000' : formatNumber(passationsToConclude);
}

function formatRangeOfPassations(fewest, most) {
  return fewest === most ? formatNumber(fewest) : `de ${formatNumber(fewest)} à ${formatNumber(most)}`;
}

function renderUndecidedNotice(results) {
  const undecidedFailures = listFamily2UndecidedFailures(results);
  if (undecidedFailures.length === 0) {
    return '';
  }
  const reachable = undecidedFailures
    .map(({ passationsToConclude }) => passationsToConclude)
    .filter((passationsToConclude) => passationsToConclude !== null);
  const outOfReach = undecidedFailures.length - reachable.length;
  const parts = [
    reachable.length === 0
      ? null
      : `${formatRangeOfPassations(Math.min(...reachable), Math.max(...reachable))} passations par cellule`,
    outOfReach === 0 ? null : `${formatNumber(outOfReach)} cellule(s) hors de portée (plus de 50 000)`,
  ].filter(Boolean);
  return `<p class="notice">${formatNumber(undecidedFailures.length)} cellule(s) en échec le sont seulement sur H2.2 encore indécise (IC du coût qui contient la marge) : leur verdict peut changer avec plus de passations. Passations pour conclure, estimées sur les résultats obtenus (même coût moyen, même dispersion) : ${parts.join(' ; ')} ; détail dans « Cellules en échec ».</p>`;
}

function renderFailedCells(cells, thresholds) {
  const failedCells = cells.filter(({ passed }) => !passed);
  if (failedCells.length === 0) {
    return '<p>Aucune cellule en échec.</p>';
  }
  return renderTable(
    [
      'Profil',
      'Paramétrage',
      'θ',
      'Hypothèses en échec',
      'I1 servies',
      'I2 coût [IC]',
      'I3 couverture [IC]',
      'Couverture F1',
      'Biais F2 / F1',
      'Passations pour conclure',
    ],
    failedCells.map((cell) => [
      escapeHtml(cell.cell.targetProfileId),
      escapeHtml(formatSetting(cell.cell)),
      formatNumber(cell.cell.capacity),
      cell.failedHypotheses.join(', '),
      formatPercent(cell.servedShare),
      `${formatNumber(cell.meanCost)} ${formatInterval(cell.costInterval)}`,
      `${formatPercent(cell.coverage)} ${formatInterval(cell.coverageInterval, formatPercent)}`,
      formatPercent(cell.family1.coverage),
      `${formatNumber(cell.family2.bias)} / ${formatNumber(cell.family1.bias)}`,
      cell.undecidedHypotheses.includes('H2.2')
        ? formatPassationsToConclude(findFamily2PassationsToConclude(cell, thresholds))
        : '—',
    ]),
  );
}

function renderCells(cells, positions) {
  return renderTable(
    [
      'Profil',
      'Paramétrage',
      'θ',
      'n',
      'I1 servies',
      ...positions.map((position) => `I1 ${position}e`),
      'I2 coût moyen',
      'I2 IC',
      'I3 couverture',
      'I3 IC',
      'I3 couverture F1 (paires)',
      'I4 acquis vus (médiane)',
      ...Object.values(CAUSE_LABELS).map((label) => `I5 ${label}`),
      'Biais F2 / F1',
      'H2.1',
      'H2.2',
      'H2.3',
    ],
    cells.map((cell) => [
      escapeHtml(cell.cell.targetProfileId),
      escapeHtml(formatSetting(cell.cell)),
      formatNumber(cell.cell.capacity),
      formatNumber(cell.n),
      formatPercent(cell.servedShare),
      ...cell.servedByPosition.map(({ servedShare }) => formatPercent(servedShare)),
      formatNumber(cell.meanCost),
      formatInterval(cell.costInterval),
      formatPercent(cell.coverage),
      formatInterval(cell.coverageInterval, formatPercent),
      formatPercent(cell.family1.coverage),
      formatNumber(cell.profileSkillsSeen.median),
      ...Object.keys(CAUSE_LABELS).map((cause) => formatNumber(cell.unservedByCause[cause])),
      `${formatNumber(cell.family2.bias)} / ${formatNumber(cell.family1.bias)}`,
      formatVerdict(cell.verdicts['H2.1']),
      formatVerdict(cell.verdicts['H2.2']),
      formatVerdict(cell.verdicts['H2.3']),
    ]),
  );
}

const TABS = Object.freeze([
  { id: 'summary', label: '1. Résumé' },
  { id: 'synthesis', label: '2. Synthèse et contrôles' },
  { id: 'cells', label: '3. Cellules' },
  { id: 'charts', label: '4. Graphiques' },
]);

/**
 * Results page of the family 2 final analysis (`rapport.html`), organised like the family 1 page:
 * summary (what was done, decision, how to read, hypotheses, indicators), synthesis and checks, cells, charts.
 * @param {{ results: object, preliminaryChecks: object, generatedAt: string }} params
 * @returns {string}
 */
export function renderFamily2ResultsHtml({ results, preliminaryChecks, generatedAt }) {
  const chartSpecs = buildFamily2ChartSpecs(results);
  const runSummary = summarizeFamily2Run({ results, preliminaryChecks });
  const scripts = VEGA_SCRIPTS.map((source) => `<script src="${source}"></script>`).join('\n');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Famille 2 : résultats</title>
${scripts}
<style>${STYLE}</style>
</head>
<body>
<h1>Résultats de la famille 2 : acquis du profil à des positions imposées</h1>
${renderRulesNotice(results.rulesVersion)}
<p class="muted">Analyse <code>${escapeHtml(results.analysisId)}</code>, générée le ${escapeHtml(generatedAt)} ; plan <code>${escapeHtml(results.planName)}</code>, version ${escapeHtml(results.versionId)} ; lancements de la famille 2 : <code>${escapeHtml(results.simulationIds.join(', '))}</code>.</p>

<nav class="tabs" role="tablist">
${TABS.map(({ id, label }) => `  <button type="button" role="tab" data-tab="${id}">${label}</button>`).join('\n')}
</nav>

${renderSummaryTab({
  results,
  preliminaryChecks,
  hypotheses: buildFamily2HypothesisDefinitions(results.thresholds),
  indicators: buildFamily2IndicatorDefinitions(),
  runSummary,
})}

<section class="tab-panel" id="tab-synthesis" role="tabpanel">
<h2>Synthèse par profil</h2>
${renderReading([
  'Verdict sur la bande de validité de la famille 1 (même paramétrage) : un échec hors de cette bande est marqué « hors bande » et n’empêche pas le profil d’être acceptable.',
  'Plage tenue : plus grand intervalle de θ autour de 0 où toutes les cellules réussissent.',
  'Chaque profil est jugé séparément pour chaque paramétrage ; il n’y a pas de choix entre profils ni entre paramétrages.',
])}
${renderProfiles(results.profiles)}

<h2>Cellules en échec</h2>
${renderReading([
  'Pour chaque cellule en échec : hypothèses en cause et valeurs qui les expliquent.',
  'Biais F2 / F1 et couverture F1 : calculés sur les mêmes passations appariées, pour séparer l’effet des positions imposées de celui de la banque.',
  'Passations pour conclure (H2.2 indécise) : plus petit nombre de paires (par pas de 100) où l’IC du coût ne contiendrait plus la marge, si le coût moyen et sa dispersion se maintiennent ; une estimation, à refaire après les nouvelles passations.',
])}
${renderFailedCells(results.cells, results.thresholds)}

<h2>Contrôles préalables</h2>
${renderReading([
  'Anomalies signalées, jamais corrigées : passations trop courtes, règle d’écart levée faute de questions.',
  'Appariement : chaque passation doit avoir sa jumelle de même graine en famille 1 ; sinon, H2.2 ne porte que sur les paires.',
])}
${renderChecks(preliminaryChecks)}
</section>

<section class="tab-panel" id="tab-cells" role="tabpanel">
<h2>Toutes les cellules</h2>
${renderReading([
  'n : passations de la cellule (200, ou 500 si H2.2 était indécise au temps 1).',
  'I1 par position : part servie à la 4e, 9e, 14e, 19e question ; I5 : positions non servies par cause.',
  'I2 : coût moyen apparié et son IC ; I3 : couverture de la famille 2 et son IC, couverture de la famille 1 sur les mêmes passations.',
])}
${renderCells(results.cells, results.positions)}
</section>

<section class="tab-panel" id="tab-charts" role="tabpanel">
${renderKey('Lecture commune à tous les graphiques', [
  '<strong>Axe horizontal</strong> = θ réel du candidat simulé ; <strong>couleur</strong> = profil et paramétrage (ou position, pour I1, le paramétrage y étant donné par le trait).',
  '<strong>Point</strong> = valeur de la cellule ; <strong>barre verticale</strong> = intervalle de confiance à 95 % (plus elle est courte, plus la valeur est sûre).',
  '<strong>Bande verte</strong> = zone de réussite ; <strong>ligne rouge pointillée</strong> = seuil.',
  'Survol d’un point : détail de la cellule.',
])}
${chartSpecs
  .map(
    ({ id, title }) =>
      `<h2>${escapeHtml(title)}</h2>\n${renderKey('Clés de lecture', CHART_KEYS[id], id)}\n<div class="chart" id="${id}" data-title="${escapeHtml(title)}"></div>`,
  )
  .join('\n')}
</section>

<script type="application/json" id="charts-data">${toEmbeddedJson(chartSpecs.map(({ id, spec }) => ({ id, spec })))}</script>
${CHART_DIALOG_HTML}
<script>${CHARTS_CLIENT_SCRIPT}</script>
</body>
</html>
`;
}
