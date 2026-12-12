import { DEPARTURE_CURVE_CAPACITIES } from './departure-effect.js';

// Pinned versions of the charting libraries, loaded from a CDN by the page (opened locally in a browser).
export const VEGA_SCRIPTS = Object.freeze([
  'https://cdn.jsdelivr.net/npm/vega@5.30.0',
  'https://cdn.jsdelivr.net/npm/vega-lite@5.21.0',
  'https://cdn.jsdelivr.net/npm/vega-embed@6.26.0',
]);

/**
 * JSON safe to embed in a `<script type="application/json">` element.
 * @param {object} value
 * @returns {string}
 */
export function toEmbeddedJson(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

export const STYLE = `
:root { --background: #ffffff; --surface: #f4f5f7; --text: #1d2129; --muted: #5f6672; --border: #d9dce1; --accent: #2f5bd3;
  --ok: #1f7a3d; --ko: #b42318; --warning-background: #fff4e5; --warning-text: #8a4b00; --retained-background: #e6f4ea; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { color-scheme: dark; --background: #15171b; --surface: #1f2228;
  --text: #e6e8eb; --muted: #a0a6b0; --border: #343841; --accent: #8aa8ff; --ok: #6fcf8f; --ko: #ff8a80;
  --warning-background: #3a2a12; --warning-text: #f3c27a; --retained-background: #1d3a26; } }
:root[data-theme="dark"] { color-scheme: dark; --background: #15171b; --surface: #1f2228; --text: #e6e8eb; --muted: #a0a6b0;
  --border: #343841; --accent: #8aa8ff; --ok: #6fcf8f; --ko: #ff8a80; --warning-background: #3a2a12; --warning-text: #f3c27a;
  --retained-background: #1d3a26; }
[hidden] { display: none !important; }
body { background: var(--background); color: var(--text); font: 14px/1.5 system-ui, sans-serif; margin: 0; padding-inline: max(16px, 3vw); padding-block: 24px; }
h1 { font-size: 1.4rem; margin: 0 0 4px; } h2 { font-size: 1.15rem; margin: 32px 0 6px; } h3 { font-size: 1rem; margin: 20px 0 4px; }
code { font-size: 0.85rem; }
.muted { color: var(--muted); } .ok { color: var(--ok); font-weight: 600; } .ko { color: var(--ko); font-weight: 600; }
.notice { background: var(--warning-background); color: var(--warning-text); border-radius: 6px; padding: 8px 12px; }
.filters { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 1; display: flex; flex-wrap: wrap; gap: 16px; padding: 10px 0;
  background: var(--background); border-bottom: 1px solid var(--border); }
.filters label { display: flex; flex-direction: column; font-size: 0.85rem; color: var(--muted); }
select { font: inherit; padding: 4px 8px; }
.table-wrapper { overflow-x: auto; border: 1px solid var(--border); border-radius: 6px; margin-top: 8px; }
table { border-collapse: collapse; width: 100%; } th, td { padding: 6px 10px; border-bottom: 1px solid var(--border); text-align: left; white-space: nowrap; }
th { background: var(--surface); }
tr.retained td { background: var(--retained-background); color: var(--text); } tr.retained td:first-child { border-left: 4px solid var(--ok); }
.retained-badge, .retained-value { color: var(--background); background: var(--ok); border-radius: 4px; padding: 0 6px; font-weight: 600; }
.chart { overflow-x: auto; margin-top: 8px; cursor: zoom-in; } .reading { margin: 4px 0 0; padding-left: 20px; }
.caption { margin: 2px 0 0; font-size: 0.85rem; color: var(--muted); }
.tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 16px; border-bottom: 1px solid var(--border); }
.tabs button { font: inherit; padding: 8px 14px; border: 1px solid var(--border); border-bottom: none; border-radius: 6px 6px 0 0;
  background: var(--surface); color: var(--muted); cursor: pointer; }
.tabs button[aria-selected="true"] { background: var(--background); color: var(--text); font-weight: 600; margin-bottom: -1px; }
.key { background: var(--surface); border-left: 3px solid var(--accent); border-radius: 4px; padding: 8px 12px; margin-top: 8px; }
.key ul { margin: 4px 0 0; padding-left: 20px; }
tr.setting-row td { background: var(--surface); font-weight: 600; white-space: normal; }
td.count { text-align: right; font-variant-numeric: tabular-nums; }
dialog.chart-dialog { width: min(96vw, 1800px); max-height: 94vh; border: 1px solid var(--border); border-radius: 8px;
  background: var(--background); color: var(--text); padding: 12px 16px; }
dialog.chart-dialog::backdrop { background: rgb(0 0 0 / 55%); }
.dialog-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.dialog-header button { font: inherit; padding: 4px 12px; cursor: pointer; }
#dialog-chart { overflow: auto; }
`;

// Runs in the browser: reads the embedded JSON, fills the tables, draws the charts with Vega-Lite.
const CLIENT_SCRIPT = String.raw`
const page = JSON.parse(document.getElementById('results-data').textContent);
const thresholds = page.thresholds;
const departureSelect = document.getElementById('filter-departure');
const variationSelect = document.getElementById('filter-variation');
const capacitySelect = document.getElementById('filter-capacity');

const departures = [...new Set(page.cells.map((cell) => cell.initialCapacity))].sort((a, b) => a - b);
const variations = [...new Set(page.cells.map((cell) => cell.variationPercent))].sort((a, b) => b - a);
const capacities = [...new Set(page.cells.map((cell) => cell.capacity))].sort((a, b) => a - b);
departures.forEach((value) => departureSelect.add(new Option(value, value)));
variations.forEach((value) => variationSelect.add(new Option(value, value)));
capacities.forEach((value) => capacitySelect.add(new Option(value, value, value === 0, value === 0)));

function escapeText(text) {
  return String(text).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function cssColor(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function percent(value) { return (value * 100).toFixed(1) + ' %'; }
function formatRange(range) { return range ? '[' + range[0] + ' ; ' + range[1] + ']' : 'aucune'; }
function passationsText() {
  const { minimum, maximum } = page.passationsPerCell;
  return minimum === maximum ? minimum + ' passations par cellule' : minimum + ' à ' + maximum + ' passations par cellule';
}

document.getElementById('subtitle').innerHTML =
  'Analyse <code>' + escapeText(page.analysisId) + '</code> · plan ' + escapeText(page.planName) + ' · version ' + escapeText(page.versionId) +
  ' · ' + page.cells.length + ' cellules · ' + passationsText() + ' · page générée le ' + escapeText(page.generatedAt) +
  '<br>Lancements lus : ' + page.simulationIds.map((id) => '<code>' + escapeText(id) + '</code>').join(', ') +
  (page.reusedSimulationIds.length ? ' · passations réutilisées de : ' + page.reusedSimulationIds.map((id) => '<code>' + escapeText(id) + '</code>').join(', ') : '') +
  (page.planKeys.length ? ' · plan sur le bucket : ' + page.planKeys.map((key) => '<code>' + escapeText(key) + '</code>').join(', ') : '');

function renderRulesNotice() {
  const notice = document.getElementById('rules-notice');
  if (!page.outdatedRules) { notice.hidden = true; return; }
  const { rulesVersion, currentRulesVersion } = page.outdatedRules;
  notice.textContent = 'Analyse calculée avec les règles ' + (rulesVersion ? 'du ' + rulesVersion : 'antérieures au 2026-12-09') +
    ' : ses verdicts ne sont pas recalculés, alors que les textes de cette page décrivent les règles du ' + currentRulesVersion +
    '. Relancer l’analyse pour appliquer les règles actuelles.';
}

function formatPassationsToConclude(passationsToConclude) {
  return passationsToConclude === null ? 'plus de 50 000' : passationsToConclude.toLocaleString('fr-FR');
}

function describePassationsToConclude(cells) {
  const reachable = cells.map((cell) => cell.passationsToConclude).filter((value) => value !== null);
  const outOfReach = cells.length - reachable.length;
  const fewest = Math.min(...reachable); const most = Math.max(...reachable);
  const range = reachable.length === 0 ? '' : (fewest === most ? formatPassationsToConclude(fewest)
    : 'de ' + formatPassationsToConclude(fewest) + ' à ' + formatPassationsToConclude(most)) + ' passations par cellule';
  return ' Passations pour conclure, estimées sur les résultats obtenus (même valeur observée, même dispersion) : ' +
    [range, outOfReach > 0 ? outOfReach + ' cellule(s) hors de portée (plus de 50 000)' : ''].filter(Boolean).join(' ; ') + '.';
}

function renderPassationsToConclude(cells) {
  const details = document.getElementById('passations-to-conclude');
  if (cells.length === 0) { details.hidden = true; return; }
  const header = ['Départ', 'variationPercent', 'θ', 'Passations', 'Hypothèses indécises', 'Passations pour conclure'];
  const rows = cells.map((cell) => [cell.initialCapacity, cell.variationPercent, cell.capacity, cell.n,
    cell.failedHypotheses.join(', '), formatPassationsToConclude(cell.passationsToConclude)]);
  details.innerHTML = '<summary>Cellules indécises : passations pour conclure</summary>' +
    '<p class="muted">Plus petit nombre de passations (par pas de 100) où l’intervalle ne contiendrait plus le seuil, si la valeur observée et sa dispersion se maintiennent ; une estimation, à refaire après les nouvelles passations.</p>' +
    '<div class="table-wrapper"><table><thead><tr>' + header.map((title) => '<th>' + title + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + row.map((value) => '<td>' + value + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}

function renderNotice() {
  const undecided = page.undecidedFailures;
  const notice = document.getElementById('notice');
  renderPassationsToConclude(undecided.passationsToConclude ?? []);
  if (undecided.cellCount === 0) { notice.hidden = true; return; }
  notice.textContent = undecided.cellCount + ' cellules en échec sur ' + undecided.failedCellCount +
    ' le sont seulement sur des hypothèses encore indécises (intervalle qui contient le seuil) : ' +
    undecided.byHypotheses.map((group) => group.hypotheses + ' (' + group.cellCount + ')').join(', ') +
    '. Leur verdict peut changer avec plus de passations : la bande de validité et le paramétrage retenu en dépendent.' +
    describePassationsToConclude(undecided.passationsToConclude ?? []);
}

function vegaConfig() {
  const text = cssColor('--text'); const muted = cssColor('--muted'); const border = cssColor('--border');
  return { background: null, font: 'system-ui, sans-serif',
    axis: { labelColor: muted, titleColor: text, gridColor: border, domainColor: border, tickColor: border },
    legend: { labelColor: muted, titleColor: text }, header: { labelColor: text, titleColor: text }, view: { stroke: border } };
}

function filteredCells() {
  return page.cells.filter((cell) =>
    (departureSelect.value === '' || cell.initialCapacity === Number(departureSelect.value)) &&
    (variationSelect.value === '' || cell.variationPercent === Number(variationSelect.value)));
}

const departureColor = { field: 'initialCapacity', type: 'ordinal', title: 'Départ (capacité de départ du test)', scale: { scheme: 'tableau10' } };
const capacityAxis = { field: 'capacity', type: 'quantitative', title: 'θ réel du candidat simulé', scale: { domain: page.capacityDomain } };
const variationFacet = { field: 'variationPercent', type: 'ordinal', title: 'variationPercent (variation maximale de θ̂ par question)', sort: 'descending' };

function bandLayer(low, high) {
  return { data: { values: [{ low, high }] }, mark: { type: 'rect', opacity: 0.12, color: cssColor('--ok') },
    encoding: { y: { field: 'low', type: 'quantitative' }, y2: { field: 'high' } } };
}
function ruleLayer(value) {
  return { data: { values: [{ value }] }, mark: { type: 'rule', strokeDash: [4, 4], color: cssColor('--ko') },
    encoding: { y: { field: 'value', type: 'quantitative' } } };
}

const SLOPE_ZONE = { inside: 'H1.5 jugée (|θ − départ| < ' + thresholds.slopeMaxStartDistance + ')', outside: 'Hors zone, sans verdict' };

// boundTitles: tooltip titles of the bar ends; null leaves the end out (a bar end that is not an interval bound)
// axisFormat: format of the vertical axis ('%' for a share)
function intervalChart({ cells, valueField, lowField, highField, title, layers = [], shapeField, boundTitles = ['IC bas', 'IC haut'], axisFormat }) {
  const boundTooltips = [[lowField, boundTitles[0]], [highField, boundTitles[1]]]
    .filter(([, boundTitle]) => boundTitle !== null).map(([field, boundTitle]) => ({ field, title: boundTitle, format: '.3f' }));
  const tooltip = [
    { field: 'initialCapacity', title: 'Départ' }, { field: 'variationPercent', title: 'variationPercent' },
    { field: 'capacity', title: 'θ' }, { field: 'n', title: 'Passations' }, { field: valueField, title, format: '.3f' },
    ...boundTooltips,
    { field: 'undecidedText', title: 'Indécises' }, { field: 'passationsToConcludeText', title: 'Passations pour conclure' }];
  const shape = shapeField
    ? { shape: { field: shapeField, type: 'nominal', title: 'Zone de H1.5', scale: { domain: [SLOPE_ZONE.inside, SLOPE_ZONE.outside], range: ['circle', 'triangle-up'] } } }
    : {};
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json', config: vegaConfig(),
    data: { values: cells }, facet: { column: variationFacet },
    spec: { width: 380, height: 240, layer: [
      ...layers,
      { mark: { type: 'errorbar', ticks: false, opacity: 0.6 }, encoding: { x: capacityAxis, y: { field: lowField, type: 'quantitative', title, ...(axisFormat && { axis: { format: axisFormat } }) }, y2: { field: highField }, color: departureColor } },
      { mark: { type: 'line', opacity: 0.8 }, encoding: { x: capacityAxis, y: { field: valueField, type: 'quantitative' }, color: departureColor } },
      { mark: { type: 'point', size: shapeField ? 60 : 30, filled: true, opacity: 0.9 }, encoding: { x: capacityAxis, y: { field: valueField, type: 'quantitative' }, color: departureColor, tooltip, ...shape } },
    ] },
    resolve: { scale: { y: 'shared' } },
  };
}

function withFlatIntervals(cells) {
  return cells.map((cell) => ({ ...cell,
    undecidedText: cell.undecidedHypotheses.join(', ') || '—',
    passationsToConcludeText: cell.undecidedHypotheses.length === 0 ? '—' : formatPassationsToConclude(cell.passationsToConclude ?? null),
    slopeZone: cell.inSlopeZone ? SLOPE_ZONE.inside : SLOPE_ZONE.outside,
    biasLow: cell.biasInterval?.[0] ?? null, biasHigh: cell.biasInterval?.[1] ?? null,
    coverageLow: cell.coverageInterval?.[0] ?? null, coverageHigh: cell.coverageInterval?.[1] ?? null,
    slopeLow: cell.slopeInterval?.[0] ?? null, slopeHigh: cell.slopeInterval?.[1] ?? null }));
}

// results computed before the paired comparison have no H1.4 alert
function formatDepartureAlerts(departureAlerts) {
  if (!departureAlerts) return 'non calculé';
  return departureAlerts.length === 0 ? '—' : departureAlerts.join(', ');
}

// retained setting of the choice rule, highlighted in every table
function isRetainedSetting({ initialCapacity, variationPercent }) {
  const retained = page.settings.find((setting) => setting.key === page.retained.key);
  return Boolean(retained) && retained.initialCapacity === initialCapacity && retained.variationPercent === variationPercent;
}

function renderSettingsTable() {
  const rows = page.settings.map((setting) => {
    const failures = setting.failures.length === 0 ? '—'
      : setting.failures.map((failure) => failure.capacity + ' (' + failure.failedHypotheses.join(', ') + ')').join(' · ');
    return '<tr class="' + (setting.key === page.retained.key ? 'retained' : '') + '">' +
      '<td>' + setting.initialCapacity + (setting.isCurrent ? ' <span class="muted">(actuel)</span>' : '') +
      (setting.key === page.retained.key ? ' <span class="retained-badge">retenu</span>' : '') + '</td>' +
      '<td>' + setting.variationPercent + '</td>' +
      '<td class="' + (setting.heldRange ? '' : 'ko') + '">' + formatRange(setting.heldRange) + '</td>' +
      '<td>' + (setting.heldRangeWidth ?? '—') + '</td>' +
      '<td>' + (setting.meanSquaredErrorInRange ?? '—') + '</td>' +
      '<td>' + setting.slopeHeld.held + ' / ' + setting.slopeHeld.zone + '</td>' +
      '<td>' + formatDepartureAlerts(setting.departureAlerts) + '</td>' +
      '<td style="white-space:normal">' + failures + '</td></tr>';
  }).join('');
  document.getElementById('settings-table').innerHTML =
    '<thead><tr><th>Départ</th><th>variationPercent</th><th>Bande de validité</th><th>Largeur</th><th>EQM moyenne (bande)</th><th>H1.5 tenue (zone)</th><th>H1.4 signalée (θ de la bande)</th><th>Cellules en échec (θ, critère)</th></tr></thead><tbody>' + rows + '</tbody>';
  const retained = page.settings.find((setting) => setting.key === page.retained.key);
  document.getElementById('retained').innerHTML = retained
    ? '<strong>Paramétrage retenu :</strong> départ ' + retained.initialCapacity + ', variationPercent ' + retained.variationPercent +
      ' — étape ' + page.retained.ruleStep + ' de la règle de choix (' + escapeText(page.retained.reason) + ').'
    : '<strong class="ko">Aucun paramétrage retenu</strong> — ' + escapeText(page.retained.reason) + '.';
}

function formatCapacityRanges(ranges) {
  return ranges.map(([from, to]) => (from === to ? String(from) : from + ' à ' + to)).join(' ; ');
}
function formatHypotheses(hypotheses) {
  return hypotheses.map((hypothesis) => hypothesis + (page.hypotheses.informative.includes(hypothesis) ? ' ⓘ' : '')).join(', ');
}
function failureLevelTitle(failureCount, cellCount) {
  const label = failureCount === 0 ? 'Toutes les hypothèses réussies'
    : failureCount === 1 ? '1 hypothèse en échec (n − 1)' : failureCount + ' hypothèses en échec (n − ' + failureCount + ')';
  return label + ' : ' + cellCount + ' cellule' + (cellCount > 1 ? 's' : '') + ' sur ' + page.cells.length;
}

function renderHypothesesTable() {
  const rows = page.hypotheses.definitions.map((hypothesis) =>
    '<tr><td><strong>' + hypothesis.id + '</strong>' + (hypothesis.role === 'informative' ? ' ⓘ' : '') + '</td>' +
    ['statement', 'indicator', 'criterion', 'validation'].map((field) => '<td style="white-space:normal">' + escapeText(hypothesis[field]) + '</td>').join('') +
    '<td class="' + (hypothesis.role === 'décisive' ? '' : 'muted') + '">' + hypothesis.role + '</td></tr>').join('');
  document.getElementById('hypotheses-table').innerHTML =
    '<thead><tr><th>Id</th><th>Hypothèse</th><th>Indicateur</th><th>Seuil</th><th>Validation</th><th>Rôle</th></tr></thead><tbody>' + rows + '</tbody>';
}

function renderIndicatorsTable() {
  const rows = page.indicators.map((indicator) =>
    '<tr><td><strong>' + indicator.id + '</strong></td><td>' + escapeText(indicator.name) + '</td><td>' + indicator.hypothesis + '</td>' +
    '<td style="white-space:normal">' + escapeText(indicator.computation) + '</td>' +
    '<td style="white-space:normal">' + (indicator.details.length === 0 ? '—'
      : '<ul>' + indicator.details.map((detail) => '<li>' + escapeText(detail) + '</li>').join('') + '</ul>') + '</td></tr>').join('');
  document.getElementById('indicators-table').innerHTML =
    '<thead><tr><th>Id</th><th>Indicateur</th><th>Hypothèse</th><th>Calcul</th><th>Compléments</th></tr></thead><tbody>' + rows + '</tbody>';
}

function renderFailureSummary() {
  const levels = page.summaryByFailureCount;
  const missingAllPassed = levels[0]?.failureCount !== 0
    ? '<h3>' + failureLevelTitle(0, 0) + '</h3><p class="ko">Aucune cellule ne réussit toutes les hypothèses jugées.</p>' : '';
  const levelsHtml = levels.map((level) => {
    const rows = level.groups.flatMap((group) => group.settings.map((setting, index) =>
      '<tr class="' + (isRetainedSetting(setting) ? 'retained' : '') + '">' + (index === 0 ? '<td rowspan="' + group.settings.length + '">' + (group.failedHypotheses.length ? formatHypotheses(group.failedHypotheses) : '—') +
        ' <span class="muted">(' + group.cellCount + ')</span></td>' : '') +
      '<td>' + setting.initialCapacity + (isRetainedSetting(setting) ? ' <span class="retained-badge">retenu</span>' : '') +
      '</td><td>' + setting.variationPercent + '</td>' +
      '<td style="white-space:normal">' + formatCapacityRanges(setting.capacityRanges) + ' <span class="muted">(' + setting.cellCount + ')</span></td></tr>')).join('');
    return '<h3>' + failureLevelTitle(level.failureCount, level.cellCount) + '</h3>' +
      '<div class="table-wrapper"><table><thead><tr><th>Hypothèses en échec</th><th>Départ</th><th>variationPercent</th><th>θ réels</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }).join('');
  document.getElementById('failure-summary').innerHTML = missingAllPassed + levelsHtml;
}

function renderChecksTable() {
  const checks = page.preliminaryChecks;
  if (!checks) {
    document.getElementById('checks-table').innerHTML = '<tbody><tr><td class="muted">Contrôles préalables non disponibles.</td></tr></tbody>';
    return;
  }
  const worstGap = checks.competenceGap.byCapacity.reduce((worst, entry) => (entry.share > worst.share ? entry : worst), { share: 0, capacity: '—' });
  const fewestAvailable = checks.minimumAvailableChallengesByCapacity.reduce(
    (fewest, entry) => (entry.minimum < fewest.minimum ? entry : fewest), { minimum: Infinity, capacity: '—' });
  const rows = [
    ['Passations lues', checks.numberOfPassations, ''],
    ['Passations par cellule', checks.passationsPerCell.minimum + ' à ' + checks.passationsPerCell.maximum, checks.passationsPerCell.numberOfCells + ' cellules'],
    ['Passations plus courtes que prévu', percent(checks.shortPassations.share), checks.shortPassations.count + ' passations', checks.shortPassations.count === 0],
    ['Règle d’écart entre compétences levée', percent(checks.competenceGap.share), 'pire θ : ' + worstGap.capacity + ' (' + percent(worstGap.share) + ')', checks.competenceGap.violations === 0],
    ['Questions possibles (minimum)', Number.isFinite(fewestAvailable.minimum) ? fewestAvailable.minimum : '—', 'à θ = ' + fewestAvailable.capacity],
  ].map(([label, value, detail, isOk]) =>
    '<tr><td>' + label + '</td><td class="' + (isOk === undefined ? '' : isOk ? 'ok' : 'ko') + '">' + value + '</td><td class="muted">' + detail + '</td></tr>').join('');
  document.getElementById('checks-table').innerHTML = '<thead><tr><th>Contrôle</th><th>Valeur</th><th>Détail</th></tr></thead><tbody>' + rows + '</tbody>';
}

function renderExposureTable() {
  const exposure = page.exposure;
  const container = document.getElementById('exposure-section');
  if (!exposure) {
    container.innerHTML = '<p class="muted">Exposition non disponible : résultats calculés avant son ajout ; relancer l’analyse finale pour l’obtenir.</p>';
    return;
  }
  const maxCount = Math.max(...exposure.cells.flatMap((cell) => cell.meanCompetenceCounts));
  const accent = cssColor('--accent');
  const competenceCell = (value) => '<td class="count" style="background: color-mix(in srgb, ' + accent + ' ' +
    Math.round((value / maxCount) * 45) + '%, transparent)">' + value.toFixed(2) + '</td>';
  const selectedSettings = exposure.settings
    .filter((setting) => (departureSelect.value === '' || setting.initialCapacity === Number(departureSelect.value)) &&
      (variationSelect.value === '' || setting.variationPercent === Number(variationSelect.value)))
    .sort((first, second) => first.initialCapacity - second.initialCapacity || second.variationPercent - first.variationPercent);
  const columnCount = 6 + exposure.competences.length;
  const rows = selectedSettings.map((setting) => {
    const cellsOfSetting = exposure.cells
      .filter((cell) => cell.initialCapacity === setting.initialCapacity && cell.variationPercent === setting.variationPercent)
      .sort((first, second) => first.capacity - second.capacity);
    return '<tr class="setting-row' + (isRetainedSetting(setting) ? ' retained' : '') + '"><td colspan="' + columnCount + '">Départ ' +
      setting.initialCapacity + ', variationPercent ' + setting.variationPercent +
      (isRetainedSetting(setting) ? ' <span class="retained-badge">retenu</span>' : '') + ' : <strong>' + setting.distinctChallenges + '</strong> questions distinctes vues sur l’ensemble des θ</td></tr>' +
      cellsOfSetting.map((cell) => '<tr><td class="count">' + cell.capacity + '</td><td class="count">' + cell.n + '</td>' +
        '<td class="count">' + cell.distinctChallenges + '</td>' +
        '<td class="count">' + cell.meanDistinctCompetences.toFixed(2) + '</td><td class="count">' + cell.minDistinctCompetences + '</td>' +
        '<td class="count">' + cell.meanCompetenceCounts.reduce((sum, value) => sum + value, 0).toFixed(1) + '</td>' +
        cell.meanCompetenceCounts.map(competenceCell).join('') + '</tr>').join('');
  }).join('');
  const competenceHeaders = exposure.competences.map((competence) =>
    '<th title="' + escapeText(competence.competenceId) + '">' + escapeText(competence.label) + '</th>').join('');
  container.innerHTML =
    '<div class="table-wrapper"><table><thead><tr><th>θ</th><th>Passations</th><th>Questions distinctes</th>' +
    '<th>Compétences distinctes (moy.)</th><th>(min.)</th><th>Questions (moy.)</th>' + competenceHeaders + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p class="caption">Compétences : ' + exposure.competences.map((competence) => escapeText(competence.label) + ' = ' + escapeText(competence.competenceId)).join(' · ') + '.</p>';
}

function questionChart(field, title) {
  const capacity = Number(capacitySelect.value);
  const values = filteredCells().filter((cell) => cell.capacity === capacity)
    .flatMap((cell) => cell[field].map((value, index) => ({ question: index + 1, value, initialCapacity: cell.initialCapacity, variationPercent: cell.variationPercent })));
  const numberOfQuestions = Math.max(1, ...values.map((value) => value.question));
  return { $schema: 'https://vega.github.io/schema/vega-lite/v5.json', config: vegaConfig(), data: { values },
    facet: { column: variationFacet }, spec: { width: 380, height: 220,
      layer: [
        ...(field === 'meanDeltaByQuestion' ? [{ data: { values: [{ from: 0.5, to: page.slopeQuestions + 0.5 }] }, mark: { type: 'rect', opacity: 0.08, color: cssColor('--accent') },
          encoding: { x: { field: 'from', type: 'quantitative' }, x2: { field: 'to' } } }] : []),
        { mark: { type: 'line', point: true }, encoding: {
          x: { field: 'question', type: 'quantitative', title: 'Question (rang dans le test)', scale: { domain: [1, numberOfQuestions] } },
          y: { field: 'value', type: 'quantitative', title }, color: departureColor,
          tooltip: [{ field: 'initialCapacity', title: 'Départ' }, { field: 'question', title: 'Question' }, { field: 'value', title, format: '.3f' }] } }] } };
}

// export only, in French; the file is named after the chart
function embedOptions(id) {
  return { renderer: 'svg', downloadFileName: id, actions: { export: true, source: false, compiled: false, editor: false },
    i18n: { PNG_ACTION: 'Exporter en PNG', SVG_ACTION: 'Exporter en SVG' } };
}

const chartSpecs = {};
function embed(id, spec) {
  chartSpecs[id] = spec;
  vegaEmbed('#' + id, spec, embedOptions(id));
}

function enlargedSpec(spec) {
  const numberOfFacets = variationSelect.value === '' ? variations.length : 1;
  const width = Math.max(380, Math.floor((window.innerWidth * 0.9 - 120 * numberOfFacets) / numberOfFacets));
  const height = Math.max(240, Math.floor(window.innerHeight * 0.6));
  return spec.spec ? { ...spec, spec: { ...spec.spec, width, height } } : { ...spec, width, height };
}

const chartDialog = document.getElementById('chart-dialog');
function openChart(id) {
  const chart = document.getElementById(id);
  document.getElementById('dialog-title').textContent = chart.dataset.title || '';
  document.getElementById('dialog-caption').textContent = document.getElementById('key-' + id)?.textContent.replace(/\s+/g, ' ').trim() ?? '';
  chartDialog.showModal();
  vegaEmbed('#dialog-chart', enlargedSpec(chartSpecs[id]), embedOptions(id)).then(() => moveTooltipTo(chartDialog));
}
// a modal dialog is drawn above the whole page: the Vega tooltip, attached to <body>, must move into it to stay visible
function moveTooltipTo(container) {
  const tooltipElement = document.getElementById('vg-tooltip-element');
  if (tooltipElement && tooltipElement.parentElement !== container) container.appendChild(tooltipElement);
}
// the export menu opens without enlarging the chart
document.querySelectorAll('.chart').forEach((chart) => chart.addEventListener('click', (event) => {
  if (!event.target.closest('details, .vega-actions')) openChart(chart.id);
}));
chartDialog.addEventListener('close', () => moveTooltipTo(document.body));
document.getElementById('dialog-close').addEventListener('click', () => chartDialog.close());
chartDialog.addEventListener('click', (event) => { if (event.target === chartDialog) chartDialog.close(); });

function renderConfigurationTables() {
  const configuration = page.configuration;
  if (!configuration) {
    const unavailable = '<tbody><tr><td class="muted">Configuration non disponible : régénérer la page avec render-results-page.js (ou --plan en local).</td></tr></tbody>';
    document.getElementById('fixed-table').innerHTML = unavailable;
    document.getElementById('varying-table').innerHTML = unavailable;
    return;
  }
  document.getElementById('fixed-table').innerHTML = '<thead><tr><th>Paramètre</th><th>Valeur</th><th>Nom technique</th></tr></thead><tbody>' +
    configuration.fixed.map((setting) => '<tr><td>' + escapeText(setting.label) + '</td><td><strong>' + escapeText(setting.value) +
      '</strong></td><td class="muted"><code>' + escapeText(setting.name) + '</code></td></tr>').join('') + '</tbody>';
  document.getElementById('varying-table').innerHTML = '<thead><tr><th>Paramètre</th><th>Valeurs</th><th>Nombre</th><th>Nom technique</th></tr></thead><tbody>' +
    configuration.varying.map((parameter) => '<tr><td>' + escapeText(parameter.label) + '</td><td style="white-space:normal">' + escapeText(parameter.text) +
      '</td><td class="count">' + parameter.count + '</td><td class="muted"><code>' + escapeText(parameter.name) + '</code></td></tr>').join('') +
    '<tr><td colspan="2"><strong>Cellules</strong> (produit des valeurs)</td><td class="count"><strong>' + configuration.numberOfCells + '</strong></td><td></td></tr></tbody>';
}

const TABS = ['summary', 'synthesis', 'failures', 'exposure', 'charts'];
const TABS_WITH_FILTERS = ['exposure', 'charts'];
let chartsRendered = false;
function showTab(tab) {
  const selectedTab = TABS.includes(tab) ? tab : TABS[0];
  document.querySelectorAll('.tabs button').forEach((button) => button.setAttribute('aria-selected', String(button.dataset.tab === selectedTab)));
  TABS.forEach((name) => { document.getElementById('tab-' + name).hidden = name !== selectedTab; });
  document.getElementById('filters').hidden = !TABS_WITH_FILTERS.includes(selectedTab);
  document.getElementById('filter-capacity-label').hidden = selectedTab !== 'charts';
  if (selectedTab === 'charts' && !chartsRendered) { chartsRendered = true; render(); }
  if (location.hash !== '#' + selectedTab) history.replaceState(null, '', '#' + selectedTab);
}
document.querySelectorAll('.tabs button').forEach((button) => button.addEventListener('click', () => showTab(button.dataset.tab)));

function renderVisibleCharts() { if (chartsRendered) render(); }

function render() {
  const cells = withFlatIntervals(filteredCells());
  embed('chart-bias', intervalChart({ cells, valueField: 'bias', lowField: 'biasLow', highField: 'biasHigh', title: 'Biais θ̂ − θ (en unités de θ)', layers: [bandLayer(-thresholds.bias, thresholds.bias)] }));
  embed('chart-precision', intervalChart({ cells, valueField: 'precisionShare', lowField: 'precisionLowerBound', highField: 'precisionShare', title: 'Passations avec |θ̂ − θ| < ' + thresholds.precisionError + ' (%)', layers: [ruleLayer(thresholds.precisionShare)], boundTitles: ['Borne basse unilatérale', null], axisFormat: '%' }));
  embed('chart-coverage', intervalChart({ cells, valueField: 'coverage', lowField: 'coverageLow', highField: 'coverageHigh', title: 'Couverture (% où θ ∈ θ̂ ± ' + (thresholds.coverageMultiplier ?? 'k') + ' × errorRate)', layers: [bandLayer(thresholds.coverage[0], thresholds.coverage[1])], axisFormat: '%' }));
  embed('chart-ratio', intervalChart({ cells, valueField: 'errorRateRatio', lowField: 'errorRateRatio', highField: 'errorRateRatio', title: 'errorRate / écart-type de θ̂ (1 = juste)', layers: [ruleLayer(1)], boundTitles: [null, null] }));
  const spreads = page.departureEffects.spreads.filter((spread) => variationSelect.value === '' || spread.variationPercent === Number(variationSelect.value));
  embed('chart-spread', { $schema: 'https://vega.github.io/schema/vega-lite/v5.json', config: vegaConfig(), data: { values: spreads },
    facet: { column: variationFacet }, spec: { width: 380, height: 220, layer: [ruleLayer(thresholds.departureSpread),
      { mark: { type: 'errorbar', ticks: false, opacity: 0.6, color: cssColor('--accent') }, encoding: { x: capacityAxis, y: { field: 'spreadLow', type: 'quantitative', title: 'Écart des biais entre départs (en unités de θ)' }, y2: { field: 'spreadHigh' } } },
      { mark: { type: 'point', filled: true, size: 40, color: cssColor('--accent') }, encoding: { x: capacityAxis, y: { field: 'spread', type: 'quantitative' },
        tooltip: [{ field: 'capacity', title: 'θ' }, { field: 'spread', title: 'Écart', format: '.3f' }, { field: 'spreadLow', title: 'IC bas', format: '.3f' }, { field: 'spreadHigh', title: 'IC haut', format: '.3f' },
          { field: 'highestStart', title: 'Départ au biais le plus haut' }, { field: 'lowestStart', title: 'Départ au biais le plus bas' }, { field: 'numberOfPairs', title: 'Passations appariées' }] } }] } });
  const curve = page.departureEffects.curve.filter((point) => variationSelect.value === '' || point.variationPercent === Number(variationSelect.value));
  embed('chart-departure-curve', { $schema: 'https://vega.github.io/schema/vega-lite/v5.json', config: vegaConfig(), data: { values: curve },
    facet: { column: variationFacet }, spec: { width: 380, height: 220, layer: [ruleLayer(0),
      { mark: { type: 'line', point: true }, encoding: { x: { field: 'initialCapacity', type: 'quantitative', title: 'Départ (capacité de départ du test)' },
        y: { field: 'meanError', type: 'quantitative', title: 'Biais moyen θ̂ − θ (passations appariées, en unités de θ)' }, color: { field: 'capacity', type: 'ordinal', title: 'θ réel du candidat simulé', scale: { scheme: 'tableau10' } },
        tooltip: [{ field: 'capacity', title: 'θ' }, { field: 'initialCapacity', title: 'Départ' }, { field: 'meanError', title: 'Biais moyen', format: '.3f' }] } }] } });
  embed('chart-slope', intervalChart({ cells, valueField: 'slope', lowField: 'slopeLow', highField: 'slopeHigh', title: 'Pente moyenne de θ̂ par question (questions 1–' + page.slopeQuestions + ')', layers: [ruleLayer(thresholds.slope)], shapeField: 'slopeZone' }));
  embed('chart-delta', questionChart('meanDeltaByQuestion', 'Pente moyenne Δₜ (variation de θ̂ à la question t)'));
  embed('chart-absolute-error', questionChart('meanAbsoluteErrorByQuestion', 'Erreur moyenne |θ̂ₜ − θ| (en unités de θ)'));
}

[departureSelect, variationSelect].forEach((select) => select.addEventListener('change', renderExposureTable));
[departureSelect, variationSelect, capacitySelect].forEach((select) => select.addEventListener('change', renderVisibleCharts));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderVisibleCharts);
renderRulesNotice();
renderNotice();
renderHypothesesTable();
renderIndicatorsTable();
renderFailureSummary();
renderSettingsTable();
renderChecksTable();
renderExposureTable();
renderConfigurationTables();
showTab(location.hash.slice(1));
`;

/**
 * Results page of a final analysis: one self-contained HTML file (data embedded as JSON, charts drawn by Vega-Lite),
 * to download from the bucket and open in a browser.
 * @param {object} pageData - see `buildResultsPageData`
 * @returns {string}
 */
export function renderResultsHtml(pageData) {
  const { thresholds, slopeQuestions } = pageData;
  const scripts = VEGA_SCRIPTS.map((source) => `<script src="${source}"></script>`).join('\n');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Résultats famille 1</title>
${scripts}
<style>${STYLE}</style>
</head>
<body>
<h1>Résultats de la famille 1 : estimation de la capacité</h1>
<p class="muted" id="subtitle"></p>
<p class="notice" id="rules-notice"></p>
<p class="notice" id="notice"></p>
<details id="passations-to-conclude"></details>

<nav class="tabs" role="tablist">
  <button type="button" role="tab" data-tab="summary">1. Résumé</button>
  <button type="button" role="tab" data-tab="synthesis">2. Synthèse et contrôles</button>
  <button type="button" role="tab" data-tab="failures">3. Cellules par échecs</button>
  <button type="button" role="tab" data-tab="exposure">4. Exposition</button>
  <button type="button" role="tab" data-tab="charts">5. Graphiques</button>
</nav>

<div class="filters" id="filters">
  <label>Départ<select id="filter-departure"><option value="">Tous</option></select></label>
  <label>variationPercent<select id="filter-variation"><option value="">Tous</option></select></label>
  <label id="filter-capacity-label">θ pour les courbes par question<select id="filter-capacity"></select></label>
</div>

<section class="tab-panel" id="tab-summary" role="tabpanel">
<h2>Paramètres fixes</h2>
<ul class="reading"><li>Réglages communs à toutes les cellules : configuration de la version, remplacée par le plan de simulation.</li></ul>
<div class="table-wrapper"><table id="fixed-table"></table></div>

<h2>Paramètres qui varient</h2>
<ul class="reading"><li>Une cellule = une combinaison de ces valeurs ; un paramétrage = (départ, variationPercent), testé sur tous les θ.</li></ul>
<div class="table-wrapper"><table id="varying-table"></table></div>

<h2>Hypothèses testées</h2>
<ul class="reading">
  <li>Question : un candidat de capacité θ connue passe un test ; θ̂ à la fin du test est-il une bonne estimation de θ ?</li>
  <li>Une cellule est réussie si H1.1, H1.2 et H1.3 (décisives) le sont.</li>
  <li>Un paramétrage est jugé sur sa bande de validité autour de θ = 0 ; les échecs au bord de la banque sont une limite de la banque, hors verdict.</li>
</ul>
<div class="table-wrapper"><table id="hypotheses-table"></table></div>

<h2>Indicateurs</h2>
<ul class="reading">
  <li>Tous calculés pour chaque θ réel et chaque paramétrage, sur θ̂ à la fin du test (sauf I5, calculé sur les ${slopeQuestions} premières questions).</li>
  <li>Écartés : borne théorique de la banque, précision pondérée par la population (plus tard, comme repères) ; classement en niveaux.</li>
</ul>
<div class="table-wrapper"><table id="indicators-table"></table></div>
</section>

<section class="tab-panel" id="tab-synthesis" role="tabpanel">
<h2>Synthèse</h2>
<p id="retained"></p>
<ul class="reading">
  <li>Bande de validité : plus grand intervalle de θ autour de 0 où toutes les cellules du paramétrage sont réussies ; aucune si θ = 0 échoue.</li>
  <li>Les échecs hors de la bande (bord de la banque) sont listés mais n'entrent pas dans le verdict.</li>
  <li>Règle de choix : 1. plus grande bande de validité ; 2. à égalité, paramétrage actuel s'il en fait partie ; 3. sinon, plus petite erreur quadratique moyenne (EQM) sur la bande.</li>
</ul>
<div class="table-wrapper"><table id="settings-table"></table></div>

<h2>Contrôles préalables</h2>
<ul class="reading"><li>Anomalies de la simulation, signalées sans correction : passations trop courtes (banque épuisée), règle d'écart entre compétences levée faute de questions, nombre minimal de questions possibles.</li></ul>
<div class="table-wrapper"><table id="checks-table"></table></div>
</section>

<section class="tab-panel" id="tab-failures" role="tabpanel">
<h2>Cellules selon le nombre d'hypothèses en échec</h2>
<ul class="reading">
  <li>Cellule = (départ, variationPercent, θ réel). Hypothèses comptées : celles jugées sur la cellule (H1.5 seulement si |θ − départ| &lt; ${thresholds.slopeMaxStartDistance}).</li>
  <li>H1.4 et H1.5 sont <em>informatives</em> (marquées ⓘ) : comptées ici, mais sans effet sur l'acceptation ni sur le choix du paramétrage.</li>
</ul>
<div id="failure-summary"></div>
</section>

<section class="tab-panel" id="tab-exposure" role="tabpanel">
<h2>Exposition : questions et compétences</h2>
<ul class="reading">
  <li>Ligne grisée : par paramétrage, nombre de questions distinctes vues sur l'ensemble des θ simulés.</li>
  <li>Par cellule : questions distinctes vues sur toutes ses passations ; nombre moyen (et minimum) de compétences distinctes dans une passation.</li>
  <li>Colonnes 1.1, 1.2… (index des compétences, ordre croissant) : nombre moyen de fois où la compétence est vue dans une passation (leur somme = longueur moyenne du test) ; plus la case est foncée, plus la compétence est vue. Survol de l'en-tête : identifiant de la compétence. Filtres : départ et variationPercent.</li>
</ul>
<div id="exposure-section"></div>
</section>

<section class="tab-panel" id="tab-charts" role="tabpanel">
<div class="key">
  <strong>Lecture commune à tous les graphiques</strong>
  <ul>
    <li><strong>Couleur</strong> = capacité de départ ; une <strong>colonne</strong> par valeur de variationPercent ; <strong>axe horizontal</strong> = θ réel du candidat simulé.</li>
    <li><strong>Point</strong> = valeur moyenne sur les passations de la cellule ; <strong>barre verticale</strong> = intervalle de confiance à ${thresholds.confidence * 100} % (plus elle est courte, plus la valeur est sûre).</li>
    <li><strong>Bande verte</strong> = zone de réussite ; <strong>ligne rouge pointillée</strong> = seuil à ne pas franchir.</li>
    <li>Survol d'un point : détail de la cellule (passations, valeur, IC, hypothèses indécises) ; <strong>clic sur un graphique : il s'ouvre en grand</strong>.</li>
    <li>Filtres en haut : limiter à un départ ou à une valeur de variationPercent.</li>
  </ul>
</div>

<h2>I1. Biais (H1.1)</h2>
<div class="key" id="key-chart-bias">
  <strong>Clés de lecture</strong>
  <ul>
    <li>Point = biais moyen θ̂ − θ : au-dessus de 0, le test surestime le candidat ; en dessous, il le sous-estime.</li>
    <li>H1.1 réussie si <strong>toute la barre</strong> reste dans la bande verte ±${thresholds.bias}.</li>
    <li>À surveiller : points qui sortent de la bande aux extrêmes de θ (bord de la banque de questions).</li>
  </ul>
</div>
<div class="chart" id="chart-bias" data-title="I1. Biais (H1.1)"></div>

<h2>I2. Erreur (H1.2)</h2>
<div class="key" id="key-chart-precision">
  <strong>Clés de lecture</strong>
  <ul>
    <li>Point = part des passations dont l'erreur |θ̂ − θ| est inférieure à ${thresholds.precisionError}.</li>
    <li>Ici la barre va de la <strong>borne basse unilatérale</strong> (en bas) jusqu'à la part observée (en haut).</li>
    <li>H1.2 réussie si le <strong>bas de la barre</strong> reste au-dessus de la ligne rouge à ${thresholds.precisionShare * 100} %.</li>
  </ul>
</div>
<div class="chart" id="chart-precision" data-title="I2. Erreur (H1.2)"></div>

<h2>I3. Calibration de errorRate (H1.3)</h2>
<div class="key" id="key-chart-coverage">
  <strong>Clés de lecture : couverture</strong>
  <ul>
    <li>Point = part des passations où θ est dans θ̂ ± ${thresholds.coverageMultiplier} × errorRate ; la cible théorique est 95 %.</li>
    <li>H1.3 en échec seulement si <strong>toute la barre</strong> est hors de la bande verte ${thresholds.coverage[0] * 100}–${thresholds.coverage[1] * 100} % ; une barre qui la touche est réussie.</li>
    <li>Sous la bande : errorRate est trop optimiste (θ̂ annoncé plus précis qu'il ne l'est) ; au-dessus : trop prudent.</li>
  </ul>
</div>
<div class="chart" id="chart-coverage" data-title="I3. Couverture (H1.3)"></div>
<div class="key" id="key-chart-ratio">
  <strong>Clés de lecture : errorRate / écart-type</strong>
  <ul>
    <li>Point = errorRate moyen divisé par l'écart-type réel de θ̂ (pas d'intervalle : une valeur par cellule).</li>
    <li>Ligne rouge pointillée à 1 : errorRate juste ; <strong>en dessous de 1</strong>, errorRate sous-estime l'incertitude (couverture trop faible) ; au-dessus, il la surestime.</li>
  </ul>
</div>
<div class="chart" id="chart-ratio" data-title="I3. errorRate / écart-type de θ̂"></div>

<h2>I4. Effet du départ (H1.4, informative)</h2>
<div class="key" id="key-chart-spread">
  <strong>Clés de lecture : écart entre départs</strong>
  <ul>
    <li>Point = écart entre le plus grand et le plus petit biais moyen des différents départs, pour un θ et une valeur de variationPercent, calculé sur les mêmes candidats (passations appariées : même graine à chaque départ).</li>
    <li>Barre verticale = IC à ${thresholds.confidence * 100} % de la différence appariée entre ces deux départs extrêmes.</li>
    <li>Petit écart : après le test, θ̂ ne dépend plus du départ. Lecture : écart ≤ ${thresholds.departureSpread} (ligne rouge pointillée) ; signalée dans la synthèse si l'écart dépasse ce seuil sur un θ de la bande de validité.</li>
    <li>Informative : ne change ni l'acceptation ni le choix du paramétrage.</li>
  </ul>
</div>
<div class="chart" id="chart-spread" data-title="I4. Effet du départ (H1.4)"></div>
<div class="key" id="key-chart-departure-curve">
  <strong>Clés de lecture : biais selon le départ</strong>
  <ul>
    <li>Pour θ = ${DEPARTURE_CURVE_CAPACITIES.join(', ')} (ceux de la grille) : biais moyen θ̂ − θ de chaque départ, sur les passations appariées.</li>
    <li>Courbe plate : le départ n'influe pas sur θ̂ final ; courbe qui monte : θ̂ reste attiré vers le départ (a priori recentré).</li>
  </ul>
</div>
<div class="chart" id="chart-departure-curve" data-title="I4. Biais selon le départ"></div>

<h2>I5. Pente initiale (H1.5, informative)</h2>
<div class="key" id="key-chart-slope">
  <strong>Clés de lecture</strong>
  <ul>
    <li>Point = variation moyenne de θ̂ d'une question à l'autre, sur les questions 1 à ${slopeQuestions} : plus elle est forte, plus θ̂ bouge en début de test.</li>
    <li><strong>Rond</strong> = |θ − départ| &lt; ${thresholds.slopeMaxStartDistance} : H1.5 jugée, échec si la barre dépasse la ligne rouge à c = ${thresholds.slope}.</li>
    <li><strong>Triangle</strong> = hors zone (départ loin de θ) : pente tracée pour information, sans verdict ; elle est forcément forte, θ̂ devant parcourir au moins |θ − départ|.</li>
  </ul>
</div>
<div class="chart" id="chart-slope" data-title="I5. Pente initiale (H1.5)"></div>

<h2>Évolution au fil des questions</h2>
<div class="key" id="key-chart-delta">
  <strong>Clés de lecture : pente par question</strong>
  <ul>
    <li>Pour le θ choisi dans le filtre « θ pour les courbes par question » : variation moyenne |θ̂ₜ − θ̂ₜ₋₁| après chaque question.</li>
    <li>Zone bleutée = questions 1 à ${slopeQuestions}, celles de H1.5. Une courbe qui retombe vite : θ̂ se stabilise vite.</li>
  </ul>
</div>
<div class="chart" id="chart-delta" data-title="Pente moyenne Δₜ par question"></div>
<div class="key" id="key-chart-absolute-error">
  <strong>Clés de lecture : erreur par question</strong>
  <ul>
    <li>Pour le même θ : erreur moyenne |θ̂ₜ − θ| après chaque question.</li>
    <li>Le premier point est l'erreur après la 1re question (avant le test, elle vaut |départ − θ|) ; la courbe doit descendre ; comparer les départs montre combien de questions coûte un départ éloigné.</li>
  </ul>
</div>
<div class="chart" id="chart-absolute-error" data-title="Erreur moyenne |θ̂ₜ − θ| par question"></div>
</section>

<dialog class="chart-dialog" id="chart-dialog">
  <div class="dialog-header"><strong id="dialog-title"></strong><button type="button" id="dialog-close">Fermer</button></div>
  <div id="dialog-chart"></div>
  <p class="caption" id="dialog-caption"></p>
</dialog>

<script type="application/json" id="results-data">${toEmbeddedJson(pageData)}</script>
<script>${CLIENT_SCRIPT}</script>
</body>
</html>
`;
}
