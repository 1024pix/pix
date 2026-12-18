import { CHART_DIALOG_HTML, CHARTS_CLIENT_SCRIPT } from './charts-client-html.js';
import {
  computeMaximumFalseStops,
  computeMinimumUsefulStops,
  listUndecidedConfigurations,
} from './early-stop-decisions.js';
import { STYLE, toEmbeddedJson, VEGA_SCRIPTS } from './results-html.js';
import { formatNumber as formatNumberFr, formatPercent as formatPercentFr } from './results-page.js';
import { formatSetting, renderRunParameterTables } from './simulation-parameters-html.js';
import { computeClopperPearsonLowerBound, computeClopperPearsonUpperBound } from './statistics.js';

const TUNING_STAGE = 'reglage';

// fixed sizes, like the family 1 page: a chart sized on its container is not drawn in a hidden tab
const CHART_WIDTH = 640;
const CHART_HEIGHT = 300;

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

function formatVerdict(verdict) {
  return verdict ? '<span class="ok">oui</span>' : '<span class="ko">non</span>';
}

// rowClasses: class of each row (null for none), e.g. to highlight the retained configuration
function renderTable(headers, rows, rowClasses = []) {
  const head = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('');
  const body = rows
    .map((cells, index) => {
      const rowClass = rowClasses[index] ? ` class="${rowClasses[index]}"` : '';
      return `<tr${rowClass}>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`;
    })
    .join('\n');
  return `<div class="table-wrapper"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderReading(items) {
  return `<ul class="reading">${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
}

function renderKey(title, items, id = null) {
  return `<div class="key"${id ? ` id="key-${id}"` : ''}><strong>${escapeHtml(title)}</strong><ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul></div>`;
}

function passes({ verdicts }) {
  return Object.values(verdicts).every(Boolean);
}

/**
 * Short label of a configuration of R4: k, n_min and 1 − α.
 * @param {{ earlyStopConsecutiveFailures: number, earlyStopMinimumLength: number, earlyStopConfidence: number }} configuration
 * @returns {string}
 */
export function formatConfiguration({ earlyStopConsecutiveFailures, earlyStopMinimumLength, earlyStopConfidence }) {
  return `k = ${formatNumber(earlyStopConsecutiveFailures)}, n_min = ${formatNumber(earlyStopMinimumLength)}, 1 − α = ${formatNumber(earlyStopConfidence)}`;
}

/**
 * Configurations in reading order: passing ones first, then by failures spared at θ_seuil − δ.
 * @param {object[]} configurations - `configurations` of `resultats.json`
 * @returns {object[]}
 */
export function sortConfigurationsForReading(configurations) {
  return configurations.toSorted(
    (first, second) =>
      Number(passes(second)) - Number(passes(first)) ||
      second.statisticsBelow.meanSparedFailures - first.statisticsBelow.meanSparedFailures,
  );
}

/**
 * Hypotheses of family 3 as stated in the family sheet, with the thresholds actually used.
 * @param {object} thresholds - EARLY_STOP_THRESHOLDS
 * @returns {{ hypothesis: string, statement: string, indicator: string, rule: string, validation: string }[]}
 */
export function buildFamily3HypothesisDefinitions(thresholds, numberOfPassations = null) {
  const withPassations = (describeCount) =>
    numberOfPassations === null ? '' : ` ; avec ${formatNumber(numberOfPassations)} passations : ${describeCount}`;
  const maximumFalseStops = numberOfPassations && computeMaximumFalseStops({ numberOfPassations, thresholds });
  const minimumUsefulStops = numberOfPassations && computeMinimumUsefulStops({ numberOfPassations, thresholds });
  return [
    {
      hypothesis: 'H3.1',
      statement: 'Peu de faux arrêts : un candidat nettement au-dessus de θ_seuil n’est presque jamais arrêté',
      indicator: 'I1',
      rule: `Faux arrêts à θ_seuil + δ au plus ${formatPercent(thresholds.falseStopRate)}`,
      validation: `Borne haute unilatérale à ${formatPercent(thresholds.confidence)} (Clopper-Pearson)${withPassations(`${formatNumber(maximumFalseStops)} faux arrêts au plus`)}`,
    },
    {
      hypothesis: 'H3.2',
      statement: 'Beaucoup d’arrêts utiles : un candidat nettement sous θ_seuil est le plus souvent arrêté',
      indicator: 'I2',
      rule: `Arrêts à θ_seuil − δ au moins ${formatPercent(thresholds.usefulStopRate)}`,
      validation: `Borne basse unilatérale à ${formatPercent(thresholds.confidence)} (Clopper-Pearson)${withPassations(`${formatNumber(minimumUsefulStops)} arrêts au moins`)}`,
    },
    {
      hypothesis: 'H3.3',
      statement: 'La configuration retenue se confirme sur des passations neuves (pas de sur-ajustement)',
      indicator: 'I1, I2',
      rule: 'H3.1 et H3.2 sur la série de validation',
      validation: 'Vérifiée une seule fois, sur la seule configuration retenue au réglage ; pas de second choix',
    },
  ];
}

/**
 * Indicators of family 3, as described in the family sheet.
 * @returns {{ indicator: string, name: string, definition: string, use: string }[]}
 */
export function buildFamily3IndicatorDefinitions() {
  return [
    {
      indicator: 'I1',
      name: 'Faux arrêts',
      definition: 'Part des passations à θ_seuil + δ arrêtées avant la 20e réponse',
      use: 'H3.1',
    },
    {
      indicator: 'I2',
      name: 'Arrêts utiles',
      definition: 'Part des passations à θ_seuil − δ arrêtées avant la 20e réponse',
      use: 'H3.2',
    },
    {
      indicator: 'I3',
      name: 'Gain',
      definition:
        'À θ_seuil − δ, par passation : réponses fausses qui auraient suivi l’arrêt (échecs épargnés) et questions économisées (20 − pas d’arrêt)',
      use: 'Choix de la configuration',
    },
    {
      indicator: 'I4',
      name: 'Différence avec θ̂ du test complet (perte d’information)',
      definition: 'Pour les passations arrêtées : θ̂ à l’arrêt moins θ̂ à la 20e réponse de la même passation',
      use: 'Descriptif',
    },
    {
      indicator: 'Courbe',
      name: 'Courbe d’arrêt',
      definition:
        'Taux d’arrêt selon θ (grille de la famille 2 et θ autour du seuil), une courbe par configuration ; elle doit décroître avec θ',
      use: 'Descriptif',
    },
  ];
}

/**
 * What the analysis covered, for the summary: stage, θ_seuil, capacities, configurations, passations.
 * @param {{ results: object, preliminaryChecks: object }} params
 * @returns {object}
 */
export function summarizeFamily3Run({ results, preliminaryChecks }) {
  return {
    stage: results.stage,
    thetaThreshold: results.earlyStopThreshold.thetaThreshold,
    capacities: results.earlyStopThreshold.capacities,
    numberOfConfigurations: Math.max(0, ...results.settings.map(({ configurations }) => configurations.length)),
    settings: results.settings.map(({ setting, configurations }) => ({
      setting,
      passingConfigurations: configurations.filter(passes).length,
    })),
    numberOfSeriesPassations: preliminaryChecks.numberOfSeriesPassations,
    numberOfBasePassations: preliminaryChecks.numberOfBasePassations,
  };
}

// status of a configuration on the charts: the retained one always green, the others in colours without green
const CONFIGURATION_STATUS = Object.freeze({
  retained: 'Retenue',
  passing: 'Réussit H3.1 et H3.2',
  failing: 'Échoue à H3.1 ou H3.2',
});
const STATUS_DOMAIN = [CONFIGURATION_STATUS.retained, CONFIGURATION_STATUS.passing, CONFIGURATION_STATUS.failing];
// one legend for the status, under the chart: every channel of the status shares it (a channel without legend hides
// the merged one)
const STATUS_LEGEND = { title: 'Configuration (k, n_min, 1 − α)', orient: 'bottom', direction: 'horizontal' };
const STATUS_COLOR = {
  field: 'status',
  type: 'nominal',
  scale: { domain: STATUS_DOMAIN, range: ['#1f7a3d', '#2f6fdf', '#a3a8b0'] },
  legend: STATUS_LEGEND,
};
const STATUS_SIZE = {
  field: 'status',
  type: 'nominal',
  scale: { domain: STATUS_DOMAIN, range: [220, 70, 50] },
  legend: STATUS_LEGEND,
};
// the retained configuration drawn last, above the others
const STATUS_ORDER = { field: 'statusRank', type: 'quantitative' };
const STATUS_RANKS = Object.freeze({
  [CONFIGURATION_STATUS.failing]: 0,
  [CONFIGURATION_STATUS.passing]: 1,
  [CONFIGURATION_STATUS.retained]: 2,
});
const STATUS_STROKE_SCALE = { domain: STATUS_DOMAIN, range: [3.5, 1.2, 0.8] };
const STATUS_OPACITY_SCALE = { domain: STATUS_DOMAIN, range: [1, 0.7, 0.35] };

/**
 * One-sided bounds of a stop rate, those of H3.1 (upper) and H3.2 (lower), from the passations of a point of a curve.
 * @param {{ n: number, stopRate: number|null, confidence: number }} params
 * @returns {{ lowerBound: number|null, upperBound: number|null }}
 */
export function computeStopRateBounds({ n, stopRate, confidence }) {
  if (stopRate === null || !n) {
    return { lowerBound: null, upperBound: null };
  }
  const stoppedCount = Math.round(stopRate * n);
  return {
    lowerBound: computeClopperPearsonLowerBound(stoppedCount, n, confidence),
    upperBound: computeClopperPearsonUpperBound(stoppedCount, n, confidence),
  };
}

const ALL_VALUES = 'tous';

/**
 * Name of the Vega-Lite parameter that filters the charts on a parameter of R4.
 * @param {string} parameterName - e.g. `earlyStopMinimumLength`
 * @returns {string}
 */
export function toFilterParameterName(parameterName) {
  return `filtre_${parameterName}`;
}

/**
 * Vega-Lite parameters bound to a drop-down list, one per parameter of R4 with several tested values: « tous » or one value.
 * @param {{ name: string, shortLabel: string, values: number[] }[]} estimatedParameters
 * @returns {object[]}
 */
export function buildFilterParameters(estimatedParameters) {
  return estimatedParameters
    .filter(({ values }) => values.length > 1)
    .map(({ name, shortLabel, values }) => ({
      name: toFilterParameterName(name),
      value: ALL_VALUES,
      bind: {
        input: 'select',
        name: `${shortLabel} : `,
        options: [ALL_VALUES, ...values],
        labels: ['tous', ...values.map((value) => formatNumber(value))],
      },
    }));
}

/**
 * Vega-Lite filter keeping the rows whose parameters match the values chosen in the drop-down lists.
 * @param {string[]} filteredParameterNames - parameters of R4 with a drop-down list, e.g. `earlyStopMinimumLength`
 * @returns {{ filter: string }[]} no transform without filter
 */
export function buildFilterTransforms(filteredParameterNames) {
  if (filteredParameterNames.length === 0) {
    return [];
  }
  const conditions = filteredParameterNames.map((parameterName) => {
    const filterName = toFilterParameterName(parameterName);
    return `(${filterName} === '${ALL_VALUES}' || datum.${parameterName} === toNumber(${filterName}))`;
  });
  return [{ filter: conditions.join(' && ') }];
}

// values of the parameters of R4 of a configuration, for the filters of the charts
function pickParameterValues(configuration, estimatedParameters) {
  return Object.fromEntries(estimatedParameters.map(({ name }) => [name, configuration[name]]));
}

/**
 * Vega-Lite specifications of the family 3 charts, with fixed sizes: map of the configurations (false stops against
 * useful stops, thresholds drawn), stop curves along θ (retained configuration highlighted), gain of the configurations.
 * @param {{ configurations: object[], thresholds: object, retainedConfigurationKey: string|null, earlyStopThreshold: object }} results
 * @returns {{ id: string, title: string, spec: object }[]}
 */
export function buildFamily3ChartSpecs({ configurations, thresholds, retainedConfigurationKey, earlyStopThreshold }) {
  const statusOf = (configuration) => {
    if (configuration.configurationKey === retainedConfigurationKey) {
      return CONFIGURATION_STATUS.retained;
    }
    return passes(configuration) ? CONFIGURATION_STATUS.passing : CONFIGURATION_STATUS.failing;
  };
  const estimatedParameters = listEstimatedParameters(configurations);
  const filterParameters = buildFilterParameters(estimatedParameters);
  const filterTransforms = buildFilterTransforms(
    estimatedParameters.filter(({ values }) => values.length > 1).map(({ name }) => name),
  );
  const configurationRows = configurations.map((configuration) => ({
    ...pickParameterValues(configuration, estimatedParameters),
    configuration: formatConfiguration(configuration),
    status: statusOf(configuration),
    statusRank: STATUS_RANKS[statusOf(configuration)],
    falseStopRate: configuration.statisticsAbove.stopRate,
    falseStopLowerBound: configuration.statisticsAbove.stopRateLowerBound,
    falseStopUpperBound: configuration.statisticsAbove.stopRateUpperBound,
    usefulStopRate: configuration.statisticsBelow.stopRate,
    usefulStopLowerBound: configuration.statisticsBelow.stopRateLowerBound,
    usefulStopUpperBound: configuration.statisticsBelow.stopRateUpperBound,
    sparedFailures: configuration.statisticsBelow.meanSparedFailures,
    savedQuestions: configuration.statisticsBelow.meanSavedQuestions,
  }));
  // lines drawn in data order: the retained configuration last, above the others
  const curveRows = configurations
    .toSorted((first, second) => STATUS_RANKS[statusOf(first)] - STATUS_RANKS[statusOf(second)])
    .flatMap((configuration) =>
      configuration.stopCurve.map(({ capacity, n, stopRate }) => ({
        ...pickParameterValues(configuration, estimatedParameters),
        configuration: formatConfiguration(configuration),
        status: statusOf(configuration),
        capacity,
        stopRate,
        ...computeStopRateBounds({ n, stopRate, confidence: thresholds.confidence }),
      })),
    );
  const [lowerCapacity, , upperCapacity] = earlyStopThreshold.capacities;
  const configurationTooltip = { field: 'configuration', title: 'Configuration (k, n_min, 1 − α)' };
  const statusTooltip = { field: 'status', title: 'Statut' };
  // fixed sizes, and the drop-down lists that filter the configurations drawn
  const sized = (spec) => ({
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
    ...(filterParameters.length > 0 ? { params: filterParameters } : {}),
    ...spec,
  });
  return [
    {
      id: 'chart-map',
      title: `Carte des configurations : faux arrêts à θ_seuil + δ et arrêts utiles à θ_seuil − δ`,
      spec: sized({
        data: { values: configurationRows },
        transform: filterTransforms,
        layer: [
          {
            mark: { type: 'rule', strokeDash: [4, 4], color: '#b42318' },
            encoding: { x: { datum: thresholds.falseStopRate } },
          },
          {
            mark: { type: 'rule', strokeDash: [4, 4], color: '#b42318' },
            encoding: { y: { datum: thresholds.usefulStopRate } },
          },
          // bounds of the verdicts: horizontal bar = false stops, vertical bar = useful stops
          {
            mark: { type: 'rule' },
            encoding: {
              x: { field: 'falseStopLowerBound', type: 'quantitative' },
              x2: { field: 'falseStopUpperBound' },
              y: { field: 'usefulStopRate', type: 'quantitative' },
              color: STATUS_COLOR,
              opacity: { field: 'status', type: 'nominal', scale: STATUS_OPACITY_SCALE, legend: null },
            },
          },
          {
            mark: { type: 'rule' },
            encoding: {
              x: { field: 'falseStopRate', type: 'quantitative' },
              y: { field: 'usefulStopLowerBound', type: 'quantitative' },
              y2: { field: 'usefulStopUpperBound' },
              color: STATUS_COLOR,
              opacity: { field: 'status', type: 'nominal', scale: STATUS_OPACITY_SCALE, legend: null },
            },
          },
          {
            mark: { type: 'point', filled: true },
            encoding: {
              x: {
                field: 'falseStopRate',
                type: 'quantitative',
                title: 'Taux d’arrêt à θ_seuil + δ (faux arrêts, % des passations)',
                axis: { format: '%' },
              },
              y: {
                field: 'usefulStopRate',
                type: 'quantitative',
                title: 'Taux d’arrêt à θ_seuil − δ (arrêts utiles, % des passations)',
                axis: { format: '%' },
              },
              color: STATUS_COLOR,
              size: STATUS_SIZE,
              order: STATUS_ORDER,
              tooltip: [
                configurationTooltip,
                statusTooltip,
                { field: 'falseStopRate', title: 'Faux arrêts', format: '.2%' },
                { field: 'falseStopUpperBound', title: 'Faux arrêts : borne haute (H3.1)', format: '.2%' },
                { field: 'usefulStopRate', title: 'Arrêts utiles', format: '.2%' },
                { field: 'usefulStopLowerBound', title: 'Arrêts utiles : borne basse (H3.2)', format: '.2%' },
                { field: 'sparedFailures', title: 'Échecs épargnés en moyenne', format: '.2f' },
              ],
            },
          },
        ],
      }),
    },
    {
      id: 'chart-curves',
      title: `Taux d’arrêt selon θ (θ_seuil = ${formatNumber(earlyStopThreshold.thetaThreshold)})`,
      spec: sized({
        layer: [
          {
            // a layer of its own: one rule, whatever the data of the curves
            data: { values: [{}] },
            mark: { type: 'rule', strokeDash: [4, 4], color: '#5f6672' },
            encoding: { x: { datum: earlyStopThreshold.thetaThreshold } },
          },
          // criteria where they are judged: at least 80 % at θ_seuil − δ, at most 1 % at θ_seuil + δ
          {
            data: {
              values: [
                { capacity: lowerCapacity, criterion: thresholds.usefulStopRate },
                { capacity: upperCapacity, criterion: thresholds.falseStopRate },
              ],
            },
            mark: { type: 'tick', color: '#b42318', thickness: 2, size: 24 },
            encoding: {
              x: { field: 'capacity', type: 'quantitative' },
              y: { field: 'criterion', type: 'quantitative' },
            },
          },
          {
            data: { values: curveRows },
            transform: filterTransforms,
            mark: { type: 'rule' },
            encoding: {
              x: { field: 'capacity', type: 'quantitative' },
              y: { field: 'lowerBound', type: 'quantitative' },
              y2: { field: 'upperBound' },
              detail: { field: 'configuration' },
              color: STATUS_COLOR,
              opacity: { field: 'status', type: 'nominal', scale: STATUS_OPACITY_SCALE, legend: STATUS_LEGEND },
            },
          },
          {
            data: { values: curveRows },
            transform: filterTransforms,
            mark: { type: 'line', point: true },
            encoding: {
              x: { field: 'capacity', type: 'quantitative', title: 'θ réel du candidat simulé' },
              y: {
                field: 'stopRate',
                type: 'quantitative',
                title: 'Taux d’arrêt (% des passations arrêtées)',
                axis: { format: '%' },
              },
              detail: { field: 'configuration' },
              color: STATUS_COLOR,
              strokeWidth: { field: 'status', type: 'nominal', scale: STATUS_STROKE_SCALE, legend: STATUS_LEGEND },
              opacity: { field: 'status', type: 'nominal', scale: STATUS_OPACITY_SCALE, legend: STATUS_LEGEND },
              tooltip: [
                configurationTooltip,
                statusTooltip,
                { field: 'capacity', title: 'θ' },
                { field: 'stopRate', title: 'Taux d’arrêt', format: '.1%' },
                { field: 'lowerBound', title: 'Borne basse à 95 %', format: '.1%' },
                { field: 'upperBound', title: 'Borne haute à 95 %', format: '.1%' },
              ],
            },
          },
        ],
      }),
    },
    {
      id: 'chart-gain',
      title: 'Gain à θ_seuil − δ : échecs épargnés et questions économisées par passation',
      spec: sized({
        data: { values: configurationRows },
        transform: filterTransforms,
        mark: { type: 'point', filled: true },
        encoding: {
          x: {
            field: 'savedQuestions',
            type: 'quantitative',
            title: 'Questions économisées en moyenne (par passation)',
          },
          y: { field: 'sparedFailures', type: 'quantitative', title: 'Échecs épargnés en moyenne (par passation)' },
          color: STATUS_COLOR,
          size: STATUS_SIZE,
          order: STATUS_ORDER,
          tooltip: [
            configurationTooltip,
            statusTooltip,
            { field: 'savedQuestions', title: 'Questions économisées en moyenne', format: '.2f' },
            { field: 'sparedFailures', title: 'Échecs épargnés en moyenne', format: '.2f' },
          ],
        },
      }),
    },
  ];
}

/**
 * Results of one start seen as the results of the whole analysis (configurations, retained one, validation), so that
 * the tables and charts of a start are those of a single setting.
 * @param {object} results - `resultats.json`
 * @param {{ setting: object, configurations: object[], retainedConfigurationKey: string|null, validationPassed: boolean|null }} settingResults
 * @returns {object}
 */
export function toSettingView(results, settingResults) {
  return { ...results, ...settingResults };
}

/**
 * Charts of every start, one group per start: ids made unique by the rank of the start, titles naming the start.
 * @param {object} results - `resultats.json`
 * @returns {{ id: string, keyId: string, title: string, setting: object, spec: object }[]}
 */
export function buildFamily3ChartSpecsBySetting(results) {
  return results.settings.flatMap((settingResults, settingIndex) =>
    buildFamily3ChartSpecs(toSettingView(results, settingResults)).map(({ id, title, spec }) => ({
      id: `${id}-${settingIndex + 1}`,
      keyId: id,
      title: `${title} ; ${formatSetting(settingResults.setting)}`,
      setting: settingResults.setting,
      spec,
    })),
  );
}

const CHART_KEYS = Object.freeze({
  'chart-map': [
    'Un point par configuration de R4 ; couleur : <strong>vert</strong> = configuration retenue (gros point), <strong>bleu</strong> = réussit H3.1 et H3.2, <strong>gris</strong> = échoue à l’une des deux.',
    'Zone de réussite : à gauche de la ligne verticale (faux arrêts au plus 1 %) et au-dessus de la ligne horizontale (arrêts utiles au moins 80 %) ; les verdicts portent sur les bornes, pas sur les points.',
    'Barres : bornes unilatérales à 95 % (Clopper-Pearson) ; une configuration réussit si sa barre horizontale finit à gauche de la ligne verticale et que sa barre verticale commence au-dessus de la ligne horizontale ; une barre qui chevauche une ligne = pas assez de passations pour conclure.',
    'Plus un point est haut et à gauche, plus la configuration arrête les candidats faibles sans gêner les autres.',
  ],
  'chart-curves': [
    'Une courbe par configuration : part des passations arrêtées avant la 20e réponse, selon θ ; mêmes couleurs que la carte, la configuration retenue en vert épais ; ligne grise pointillée : θ_seuil.',
    'Barres verticales : bornes à 95 % du taux d’arrêt en chaque θ (plus larges sur la grille de la famille 2, 200 passations, que près du seuil) ; traits rouges : critères, au moins 80 % à θ_seuil − δ (H3.2, borne basse au-dessus), au plus 1 % à θ_seuil + δ (H3.1, borne haute en dessous).',
    'Attendu : proche de 100 % sous θ_seuil, proche de 0 % au-dessus ; une courbe qui remonte avec θ signale un problème (banque, positions imposées), sauf si les barres se chevauchent (bruit).',
  ],
  'chart-gain': [
    'Un point par configuration : à θ_seuil − δ, échecs épargnés (réponses fausses évitées) et questions économisées par passation ; mêmes couleurs que la carte.',
    'Le choix porte sur les échecs épargnés (axe vertical), parmi les configurations qui réussissent H3.1 et H3.2.',
  ],
});

// parameters of R4 estimated by the analysis (family 3 sheet, section 4.2): applied afterwards, off in the simulation
const ESTIMATED_PARAMETERS = Object.freeze([
  {
    name: 'earlyStopConsecutiveFailures',
    shortLabel: 'k',
    label: 'k (earlyStopConsecutiveFailures)',
    role: 'Nombre de réponses fausses consécutives à partir duquel R4 peut arrêter le test',
  },
  {
    name: 'earlyStopMinimumLength',
    shortLabel: 'n_min',
    label: 'n_min (earlyStopMinimumLength)',
    role: 'Nombre de réponses en dessous duquel R4 n’arrête jamais le test',
  },
  {
    name: 'earlyStopConfidence',
    shortLabel: '1 − α',
    label: '1 − α (earlyStopConfidence)',
    role: 'Probabilité, d’après θ̂ et errorRate, que θ soit sous θ_seuil, au-dessus de laquelle R4 arrête',
  },
]);

/**
 * Parameters of R4 the analysis estimates, with the values tested at this stage (all the grid at the tuning,
 * the retained configuration at the validation).
 * @param {object[]} configurations - `configurations` of `resultats.json`
 * @returns {{ name: string, label: string, role: string, values: number[] }[]}
 */
export function listEstimatedParameters(configurations) {
  return ESTIMATED_PARAMETERS.map((parameter) => ({
    ...parameter,
    values: [...new Set(configurations.map((configuration) => configuration[parameter.name]))].toSorted(
      (first, second) => first - second,
    ),
  }));
}

/**
 * Passations per capacity around θ_seuil (θ_seuil + δ) of the series read, null without any configuration.
 * @param {{ settings: { configurations: object[] }[] }} results
 * @returns {number|null}
 */
export function findNumberOfPassationsPerCapacity(results) {
  const [firstConfiguration] = results.settings.flatMap(({ configurations }) => configurations);
  return firstConfiguration?.statisticsAbove.n ?? null;
}

function findConfiguration(configurations, configurationKey) {
  return configurations.find((configuration) => configuration.configurationKey === configurationKey) ?? null;
}

/**
 * What is missing to conclude for one start: the configurations whose observed stop rates hold the thresholds but whose
 * bounds do not, with the passations needed (see `listUndecidedConfigurations`), in plain words.
 * @param {{ undecidedConfigurations?: object[], configurations: object[] }} settingResults
 * @returns {string} HTML, empty without such a configuration
 */
export function describeMissingPassations(settingResults) {
  const [closest] = settingResults.undecidedConfigurations ?? [];
  if (!closest) {
    return '';
  }
  const configuration = findConfiguration(settingResults.configurations, closest.configurationKey);
  const numberOfPassations = configuration.statisticsAbove.n;
  const needed =
    closest.requiredPassations === null
      ? 'même 50 000 passations par θ ne suffiraient pas'
      : `il faudrait environ ${formatNumber(closest.requiredPassations)} passations par θ (si les taux observés se maintiennent)`;
  return ` ${formatNumber(settingResults.undecidedConfigurations.length)} configuration(s) échouent seulement faute de passations : leurs taux observés tiennent les seuils, leurs bornes à 95 % non, ${formatNumber(numberOfPassations)} passations par θ ne suffisent pas à conclure ; la plus proche, ${escapeHtml(formatConfiguration(configuration))}, ${needed}.`;
}

function findRetainedConfiguration({ configurations, retainedConfigurationKey }) {
  return configurations.find(({ configurationKey }) => configurationKey === retainedConfigurationKey) ?? null;
}

function renderEstimatedParameters(results) {
  const isTuning = results.stage === TUNING_STAGE;
  const parameters = listEstimatedParameters(results.settings.flatMap(({ configurations }) => configurations));
  const retainedBySetting = results.settings.map(findRetainedConfiguration);
  const formatRetainedValue = (retained, name) =>
    retained
      ? `<span class="retained-value" title="Valeur de la configuration retenue">${escapeHtml(formatNumber(retained[name]))}</span>`
      : '—';
  const settingColumns = results.settings.map(({ setting }) => `Retenue, ${formatSetting(setting)}`);
  const emptySettingCells = results.settings.map(() => '');
  return `<h2>Paramètres à estimer</h2>
${renderReading([
  'Réglages de l’arrêt anticipé (R4) : désactivés pendant la simulation, appliqués ensuite à chaque passation avec chaque configuration.',
  isTuning
    ? 'Une configuration = une combinaison de ces valeurs ; le réglage les juge toutes, pour chaque départ séparément, et retient la meilleure de chaque départ (colonnes « Retenue », sur fond vert ; « — » : aucune).'
    : 'Validation : pour chaque départ, seule la configuration retenue au réglage est rejouée, sur des passations neuves.',
])}
${renderTable(
  ['Paramètre', 'Rôle', isTuning ? 'Valeurs testées' : 'Valeurs rejouées', 'Nombre', ...settingColumns],
  [
    ...parameters.map(({ name, label, role, values }) => [
      escapeHtml(label),
      escapeHtml(role),
      `<strong>${values.map((value) => escapeHtml(formatNumber(value))).join(' ; ')}</strong>`,
      formatNumber(values.length),
      ...retainedBySetting.map((retained) => formatRetainedValue(retained, name)),
    ]),
    [
      'θ_seuil (earlyStopCapacityThreshold)',
      escapeHtml(
        `Capacité sous laquelle R4 veut arrêter ; pas estimée : calculée sur la banque (réussite moyenne de ${formatPercent(results.earlyStopThreshold.successRate)} aux ${formatPercent(results.earlyStopThreshold.easiestShare)} de questions les plus faciles)`,
      ),
      `<strong>${formatNumber(results.earlyStopThreshold.thetaThreshold)}</strong>`,
      '1',
      ...emptySettingCells,
    ],
    [
      '<strong>Configurations</strong> (produit des valeurs, pour chaque départ)',
      '',
      '',
      `<strong>${formatNumber(parameters.reduce((product, { values }) => product * values.length, 1))}</strong>`,
      ...emptySettingCells,
    ],
  ],
)}`;
}

/**
 * Decision of one start, in plain words: configuration retained at the tuning, or validation of the retained one.
 * @param {{ stage: string }} results
 * @param {{ setting: object, configurations: object[], retainedConfigurationKey: string|null, validationPassed: boolean|null }} settingResults
 * @returns {string} HTML
 */
export function describeSettingDecision(results, settingResults) {
  const label = `<strong>${escapeHtml(formatSetting(settingResults.setting))}</strong>`;
  const retained = findRetainedConfiguration(settingResults);
  if (results.stage === TUNING_STAGE) {
    return retained
      ? `${label} : configuration retenue <strong>${escapeHtml(formatConfiguration(retained))}</strong> (le plus d'échecs épargnés à θ_seuil − δ, puis le moins de faux arrêts) ; à vérifier sur la série de validation (H3.3).`
      : `${label} : <span class="ko">aucune configuration ne réussit H3.1 et H3.2</span> ; R4 n'est pas recommandée en l'état pour ce départ.${describeMissingPassations(settingResults)}`;
  }
  return retained
    ? `${label} : validation (H3.3) de ${escapeHtml(formatConfiguration(retained))} : ${formatVerdict(settingResults.validationPassed)}.${describeMissingPassations(settingResults)}`
    : `${label} : aucune configuration retenue au réglage, rien à valider.`;
}

function renderDecision(results) {
  return renderReading(results.settings.map((settingResults) => describeSettingDecision(results, settingResults)));
}

/**
 * Rows of the configurations failing only for lack of passations, for every start without a passing configuration.
 * @param {{ settings: object[] }} results
 * @returns {{ setting: object, configuration: object, failedHypotheses: string[], requiredPassations: number|null }[]}
 */
export function listMissingPassationRows(results) {
  return results.settings
    .filter(({ configurations }) => !configurations.some(passes))
    .flatMap(({ setting, configurations, undecidedConfigurations = [] }) =>
      undecidedConfigurations.map(({ configurationKey, failedHypotheses, requiredPassations }) => ({
        setting,
        configuration: findConfiguration(configurations, configurationKey),
        failedHypotheses,
        requiredPassations,
      })),
    );
}

/**
 * Banner of the page when no configuration passes for a start: for each such start, whether more passations could
 * conclude (configurations undecided for lack of passations, the closest one first) or not.
 * @param {{ settings: object[] }} results - with `undecidedConfigurations` (see `withUndecidedConfigurations`)
 * @returns {string[]} one sentence per start without passing configuration, empty when every start has one
 */
export function describeUndecidedNotice(results) {
  return results.settings
    .filter(({ configurations }) => configurations.length > 0 && !configurations.some(passes))
    .map(({ setting, configurations, undecidedConfigurations = [] }) => {
      const label = formatSetting(setting);
      const [closest] = undecidedConfigurations;
      if (!closest) {
        return `${label} : aucune configuration ne réussit H3.1 et H3.2, et aucune n'échoue seulement faute de passations : plus de passations n'y changeraient rien.`;
      }
      const needed =
        closest.requiredPassations === null
          ? 'même 50 000 passations par θ ne suffiraient pas'
          : `environ ${formatNumber(closest.requiredPassations)} passations par θ suffiraient (si les taux observés se maintiennent)`;
      return `${label} : ${formatNumber(undecidedConfigurations.length)} configuration(s) échouent seulement faute de passations (taux observés dans les seuils, bornes à 95 % non) ; pour la plus proche, ${formatConfiguration(findConfiguration(configurations, closest.configurationKey))}, ${needed}.`;
    });
}

function renderUndecidedNotice(results) {
  const sentences = describeUndecidedNotice(results);
  return sentences.length === 0
    ? ''
    : `<div class="notice"><p>Aucune configuration retenue pour ${formatNumber(sentences.length)} départ(s) ; détail dans « Ce qui manque pour conclure » (onglet Résumé).</p><ul>${sentences.map((sentence) => `<li>${escapeHtml(sentence)}</li>`).join('')}</ul></div>`;
}

function renderMissingPassations(results) {
  const rows = listMissingPassationRows(results);
  if (rows.length === 0) {
    return '';
  }
  return `<h2>Ce qui manque pour conclure</h2>
${renderReading([
  'Configurations dont les taux observés tiennent les seuils, mais pas les bornes unilatérales à 95 % : le nombre de passations par θ ne suffit pas à conclure.',
  'Passations nécessaires : plus petit nombre par θ (par pas de 100) où H3.1 et H3.2 réussiraient avec les mêmes taux observés ; une estimation, les taux bougeront avec de nouvelles passations.',
])}
${renderTable(
  [
    'Départ',
    'Configuration',
    'Critère non tenu',
    'Faux arrêts à θ_seuil + δ (observé ; borne haute)',
    'Arrêts à θ_seuil − δ (observé ; borne basse)',
    'Passations nécessaires par θ',
  ],
  rows.map(({ setting, configuration, failedHypotheses, requiredPassations }) => [
    escapeHtml(formatSetting(setting)),
    escapeHtml(formatConfiguration(configuration)),
    escapeHtml(failedHypotheses.join(', ')),
    `${formatPercent(configuration.statisticsAbove.stopRate)} ; ${formatPercent(configuration.statisticsAbove.stopRateUpperBound)}`,
    `${formatPercent(configuration.statisticsBelow.stopRate)} ; ${formatPercent(configuration.statisticsBelow.stopRateLowerBound)}`,
    requiredPassations === null ? 'plus de 50 000' : formatNumber(requiredPassations),
  ]),
)}`;
}

function renderSummaryTab({ results, runSummary }) {
  const isTuning = results.stage === TUNING_STAGE;
  return `<section class="tab-panel" id="tab-summary" role="tabpanel">
${renderRunParameterTables(results.configuration, {
  omittedFixedSettings: [...ESTIMATED_PARAMETERS.map(({ name }) => name), 'earlyStopCapacityThreshold'],
  varyingReading:
    'Paramètres de la simulation : une cellule = une combinaison de ces valeurs ; les θ simulés sont θ_seuil − δ, θ_seuil et θ_seuil + δ.',
})}

${renderEstimatedParameters(results)}

<h2>Ce qui a été fait</h2>
${renderReading([
  'Question : existe-t-il un paramétrage de l’arrêt anticipé (R4) qui arrête la grande majorité des candidats nettement sous θ_seuil, sans presque jamais arrêter ceux qui sont au-dessus ?',
  `Étape : ${isTuning ? 'réglage (toutes les configurations, choix de la meilleure)' : 'validation (la configuration retenue au réglage, sur des passations neuves)'}.`,
  `θ_seuil = ${formatNumber(runSummary.thetaThreshold)} : capacité où la réussite moyenne aux ${formatPercent(results.earlyStopThreshold.easiestShare)} de questions les plus faciles vaut ${formatPercent(results.earlyStopThreshold.successRate)} ; θ simulés : ${escapeHtml(runSummary.capacities.map(formatNumber).join(' ; '))} (δ = ${formatNumber(results.earlyStopThreshold.indifferenceZone)}).`,
  `Départs analysés séparément : ${escapeHtml(runSummary.settings.map(({ setting }) => formatSetting(setting)).join(' ; '))} ; une configuration retenue par départ.`,
  `R4 appliquée après coup à chaque passation, sans nouvelle simulation : ${formatNumber(runSummary.numberOfConfigurations)} configuration(s) par départ ; réussissent H3.1 et H3.2 : ${escapeHtml(runSummary.settings.map(({ setting, passingConfigurations }) => `${formatSetting(setting)} : ${formatNumber(passingConfigurations)}`).join(' ; '))}.`,
  `Volume : ${formatNumber(runSummary.numberOfSeriesPassations)} passations autour du seuil${isTuning ? ` ; ${formatNumber(runSummary.numberOfBasePassations)} passations de la famille 2 pour les courbes d’arrêt (analyse <code>${escapeHtml(results.referenceAnalysisId)}</code>)` : ''}.`,
  results.tuningAnalysisId
    ? `Réglage : analyse <code>${escapeHtml(results.tuningAnalysisId)}</code>.`
    : 'Lancements lus : voir l’en-tête.',
])}

<h2>Décision par départ</h2>
${renderDecision(results)}

${renderMissingPassations(results)}

${renderKey('Comment lire ce rapport', [
  'Chaque <strong>départ</strong> (capacité de départ du test) est analysé à part : ses passations seules, ses 48 configurations jugées, sa configuration retenue.',
  'Une <strong>configuration</strong> = (k échecs consécutifs, n_min réponses au moins, confiance 1 − α) ; R4 arrête le test quand les k dernières réponses sont fausses et que θ est probablement sous θ_seuil.',
  'Les critères se jugent à θ_seuil − δ (on veut arrêter) et à θ_seuil + δ (on ne veut pas arrêter) ; autour de θ_seuil, arrêter ou non est acceptable.',
  'R4 est rejouée sur les passations déjà simulées, avec la fonction de l’API : une passation arrêtée est identique, jusqu’à l’arrêt, à la passation complète.',
  'La confiance 1 − α est un réglage, pas une probabilité réelle : errorRate est un peu optimiste (voir H1.3 de la famille 1).',
])}

<h2>Hypothèses testées</h2>
${renderTable(
  ['Hypothèse', 'Énoncé', 'Indicateur', 'Critère', 'Validation'],
  buildFamily3HypothesisDefinitions(results.thresholds, findNumberOfPassationsPerCapacity(results)).map(
    ({ hypothesis, statement, indicator, rule, validation }) => [
      hypothesis,
      escapeHtml(statement),
      escapeHtml(indicator),
      escapeHtml(rule),
      escapeHtml(validation),
    ],
  ),
)}

<h2>Indicateurs</h2>
${renderTable(
  ['Indicateur', 'Nom', 'Définition', 'Sert à'],
  buildFamily3IndicatorDefinitions().map(({ indicator, name, definition, use }) => [
    escapeHtml(indicator),
    escapeHtml(name),
    escapeHtml(definition),
    escapeHtml(use),
  ]),
)}
</section>`;
}

function renderChecks(preliminaryChecks) {
  const { earlyStopThreshold, disjointSeries } = preliminaryChecks;
  const rows = [
    ['Passations de la série', formatNumber(preliminaryChecks.numberOfSeriesPassations), '—'],
    ['Passations de la famille 2 (courbes)', formatNumber(preliminaryChecks.numberOfBasePassations), '—'],
    [
      'θ_seuil recalculé sur la banque',
      `${formatNumber(earlyStopThreshold.recomputedThetaThreshold)} (enregistré : ${formatNumber(earlyStopThreshold.recordedThetaThreshold)})`,
      'identique',
    ],
    ['Questions les plus faciles retenues', formatNumber(earlyStopThreshold.numberOfEasiestChallenges), '—'],
  ];
  if (disjointSeries) {
    rows.push(['Séries de réglage et de validation disjointes', disjointSeries.disjoint ? 'oui' : 'non', 'oui']);
  }
  return renderTable(['Contrôle', 'Valeur', 'Attendu'], rows);
}

/**
 * Confusion matrix of a configuration of R4, a stop being the positive: at θ_seuil − δ every candidate should be stopped
 * (true positives, false negatives), at θ_seuil + δ none (false positives, true negatives); θ_seuil itself, in the
 * indifference zone, is left out. Precision depends on the share of weak candidates, here that of the two series.
 * @param {{ statisticsBelow: { n: number, stoppedCount: number }, statisticsAbove: { n: number, stoppedCount: number } }} configuration
 * @returns {{ truePositives: number, falseNegatives: number, falsePositives: number, trueNegatives: number,
 *   sensitivity: number|null, specificity: number|null, precision: number|null }}
 */
export function buildConfusionMatrix({ statisticsBelow, statisticsAbove }) {
  const truePositives = statisticsBelow.stoppedCount;
  const falseNegatives = statisticsBelow.n - statisticsBelow.stoppedCount;
  const falsePositives = statisticsAbove.stoppedCount;
  const trueNegatives = statisticsAbove.n - statisticsAbove.stoppedCount;
  const share = (numerator, denominator) => (denominator === 0 ? null : numerator / denominator);
  return {
    truePositives,
    falseNegatives,
    falsePositives,
    trueNegatives,
    sensitivity: share(truePositives, truePositives + falseNegatives),
    specificity: share(trueNegatives, trueNegatives + falsePositives),
    precision: share(truePositives, truePositives + falsePositives),
  };
}

const CONFUSION_MATRIX_READING = Object.freeze([
  'Matrice de confusion, un arrêt étant le « positif » : à θ_seuil − δ, il faut arrêter (VP : arrêtées, FN : non arrêtées) ; à θ_seuil + δ, il ne faut pas arrêter (FP : arrêtées, VN : non arrêtées) ; θ_seuil, zone d’indifférence, n’y entre pas.',
  'Sensibilité = VP / (VP + FN) = arrêts utiles ; spécificité = VN / (VN + FP) = 1 − faux arrêts ; précision = VP / (VP + FP) : part des arrêts qui touchent un candidat faible.',
  'La précision dépend de la part de candidats faibles : ici celle des deux séries (autant de passations à θ_seuil − δ qu’à θ_seuil + δ), pas celle de la population réelle.',
]);

function renderConfigurations(configurations, { stage, retainedConfigurationKey }) {
  const isRetained = ({ configurationKey }) => configurationKey === retainedConfigurationKey;
  // the retained configuration first, then the reading order
  const orderedConfigurations = sortConfigurationsForReading(configurations).toSorted(
    (first, second) => Number(isRetained(second)) - Number(isRetained(first)),
  );
  return renderTable(
    [
      'Configuration',
      'Faux arrêts (θ_seuil + δ)',
      'Borne haute',
      'Arrêts utiles (θ_seuil − δ)',
      'Borne basse',
      'VP',
      'FN',
      'FP',
      'VN',
      'Sensibilité',
      'Spécificité',
      'Précision',
      'Échecs épargnés (θ_seuil − δ)',
      'Questions économisées (θ_seuil − δ)',
      'Différence avec θ̂ du test complet (médiane)',
      'Courbe décroissante',
      stage === TUNING_STAGE ? 'H3.1' : 'H3.1 (validation)',
      stage === TUNING_STAGE ? 'H3.2' : 'H3.2 (validation)',
    ],
    orderedConfigurations.map((configuration) => {
      const confusionMatrix = buildConfusionMatrix(configuration);
      const label = escapeHtml(formatConfiguration(configuration));
      return [
        isRetained(configuration) ? `<strong>${label}</strong> <span class="retained-badge">retenue</span>` : label,
        formatPercent(configuration.statisticsAbove.stopRate),
        formatPercent(configuration.statisticsAbove.stopRateUpperBound),
        formatPercent(configuration.statisticsBelow.stopRate),
        formatPercent(configuration.statisticsBelow.stopRateLowerBound),
        formatNumber(confusionMatrix.truePositives),
        formatNumber(confusionMatrix.falseNegatives),
        formatNumber(confusionMatrix.falsePositives),
        formatNumber(confusionMatrix.trueNegatives),
        formatPercent(confusionMatrix.sensitivity),
        formatPercent(confusionMatrix.specificity),
        formatPercent(confusionMatrix.precision),
        formatNumber(configuration.statisticsBelow.meanSparedFailures),
        formatNumber(configuration.statisticsBelow.meanSavedQuestions),
        formatNumber(configuration.statisticsBelow.informationLoss.median),
        configuration.decreasingStopCurve ? 'oui' : '<span class="ko">non</span>',
        formatVerdict(configuration.verdicts['H3.1']),
        formatVerdict(configuration.verdicts['H3.2']),
      ];
    }),
    orderedConfigurations.map((configuration) => (isRetained(configuration) ? 'retained' : null)),
  );
}

const TABS = Object.freeze([
  { id: 'summary', label: '1. Résumé' },
  { id: 'synthesis', label: '2. Synthèse et contrôles' },
  { id: 'configurations', label: '3. Configurations' },
  { id: 'charts', label: '4. Graphiques' },
]);

/**
 * Results page of a family 3 analysis (`rapport.html`), organised like the family 1 page:
 * summary (what was done, decision, how to read, hypotheses, indicators), synthesis and checks, configurations, charts.
 * @param {{ results: object, preliminaryChecks: object, generatedAt: string }} params
 * @returns {string}
 */
/**
 * Results with the configurations undecided for lack of passations of each start, recomputed from the rounded
 * statistics of the file for analyses computed before they were recorded.
 * @param {{ settings: object[], thresholds: object }} results - `resultats.json`
 * @returns {object}
 */
export function withUndecidedConfigurations(results) {
  return {
    ...results,
    settings: results.settings.map((settingResults) => ({
      ...settingResults,
      undecidedConfigurations:
        settingResults.undecidedConfigurations ??
        listUndecidedConfigurations({
          judgedConfigurations: settingResults.configurations,
          thresholds: results.thresholds,
        }),
    })),
  };
}

export function renderFamily3ResultsHtml({ results: storedResults, preliminaryChecks, generatedAt }) {
  const results = withUndecidedConfigurations(storedResults);
  const chartSpecs = buildFamily3ChartSpecsBySetting(results);
  const runSummary = summarizeFamily3Run({ results, preliminaryChecks });
  const scripts = VEGA_SCRIPTS.map((source) => `<script src="${source}"></script>`).join('\n');
  const thresholdWarning = preliminaryChecks.earlyStopThreshold.consistent
    ? ''
    : '<p class="notice">θ_seuil recalculé différent de celui de la série : banque différente ? Résultats à ne pas utiliser.</p>';
  const settingViews = results.settings.map((settingResults) => toSettingView(results, settingResults));
  const renderPassingConfigurations = (settingView) => {
    const passingConfigurations = sortConfigurationsForReading(settingView.configurations.filter(passes));
    return passingConfigurations.length === 0
      ? '<p>Aucune configuration ne réussit H3.1 et H3.2.</p>'
      : renderConfigurations(passingConfigurations, settingView);
  };
  const renderAllConfigurations = (settingView) =>
    settingView.configurations.length === 0
      ? '<p>Aucune configuration retenue au réglage pour ce départ : rien à valider.</p>'
      : renderConfigurations(settingView.configurations, settingView);
  const renderBySetting = (renderSetting) =>
    settingViews
      .map((settingView) => `<h3>${escapeHtml(formatSetting(settingView.setting))}</h3>\n${renderSetting(settingView)}`)
      .join('\n');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Famille 3 : arrêt anticipé</title>
${scripts}
<style>${STYLE}</style>
</head>
<body>
<h1>Résultats de la famille 3 : arrêt anticipé (R4), ${results.stage === TUNING_STAGE ? 'réglage' : 'validation'}</h1>
<p class="muted">Analyse <code>${escapeHtml(results.analysisId)}</code>, générée le ${escapeHtml(generatedAt)} ; plan <code>${escapeHtml(results.planName)}</code>, version ${escapeHtml(results.versionId)} ; lancements <code>${escapeHtml(results.simulationIds.join(', '))}</code>.</p>
${thresholdWarning}
${renderUndecidedNotice(results)}

<nav class="tabs" role="tablist">
${TABS.map(({ id, label }) => `  <button type="button" role="tab" data-tab="${id}">${label}</button>`).join('\n')}
</nav>

${renderSummaryTab({ results, runSummary })}

<section class="tab-panel" id="tab-synthesis" role="tabpanel">
<h2>Configurations qui réussissent H3.1 et H3.2, par départ</h2>
${renderReading([
  'Règle de choix, appliquée à chaque départ : parmi elles, celle qui épargne le plus d’échecs à θ_seuil − δ ; à égalité, celle qui a le moins de faux arrêts à θ_seuil + δ.',
  'Aucune : R4 n’est pas recommandée en l’état ; l’onglet Graphiques montre ce qui manque (faux arrêts ou arrêts utiles).',
  ...CONFUSION_MATRIX_READING,
])}
${renderBySetting(renderPassingConfigurations)}

<h2>Contrôles préalables</h2>
${renderReading([
  'θ_seuil est recalculé sur la banque de la série et doit être celui enregistré au lancement.',
  'Validation : ses numéros de passation ne doivent jamais recouper ceux de la série de réglage (passations neuves).',
])}
${renderChecks(preliminaryChecks)}
</section>

<section class="tab-panel" id="tab-configurations" role="tabpanel">
<h2>Toutes les configurations, par départ</h2>
${renderReading([
  'Ordre : configurations qui réussissent d’abord, puis par échecs épargnés décroissants.',
  'Bornes : borne haute unilatérale des faux arrêts (H3.1), borne basse unilatérale des arrêts utiles (H3.2), à 95 %.',
  'Différence avec θ̂ du test complet : θ̂ estimé à l’arrêt moins θ̂ estimé à la 20e réponse (si le test n’avait pas été arrêté), médiane sur les passations arrêtées ; négative : l’arrêt sous-estime le candidat ; courbe décroissante : le taux d’arrêt ne remonte jamais avec θ.',
  ...CONFUSION_MATRIX_READING,
])}
${renderBySetting(renderAllConfigurations)}
</section>

<section class="tab-panel" id="tab-charts" role="tabpanel">
${renderKey('Lecture commune à tous les graphiques', [
  'Un groupe de graphiques par départ ; <strong>point</strong> ou <strong>courbe</strong> = une configuration de R4 ; la configuration retenue pour ce départ est mise en évidence (forme ou trait épais).',
  '<strong>Ligne rouge pointillée</strong> = seuil d’un critère.',
  'Survol : détail de la configuration.',
  '<strong>Listes sous chaque graphique</strong> (k, n_min, 1 − α) : n’afficher que les configurations ayant ces valeurs ; « tous » = pas de filtre ; le graphique agrandi garde les valeurs choisies.',
])}
${results.settings
  .map(
    ({ setting }) =>
      `<h2>${escapeHtml(formatSetting(setting))}</h2>\n${chartSpecs
        .filter((chartSpec) => chartSpec.setting === setting)
        .map(
          ({ id, keyId, title }) =>
            `<h3>${escapeHtml(title)}</h3>\n${renderKey('Clés de lecture', CHART_KEYS[keyId], id)}\n<div class="chart" id="${id}" data-title="${escapeHtml(title)}"></div>`,
        )
        .join('\n')}`,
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
