// Pinned versions of the charting libraries, loaded from a CDN by the page (opened locally in a browser).
const VEGA_SCRIPTS = Object.freeze([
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

const STYLE = `
:root { --background: #ffffff; --surface: #f4f5f7; --text: #1d2129; --muted: #5f6672; --border: #d9dce1; --accent: #2f5bd3;
  --ok: #1f7a3d; --ko: #b42318; --warning-background: #fff4e5; --warning-text: #8a4b00; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { color-scheme: dark; --background: #15171b; --surface: #1f2228;
  --text: #e6e8eb; --muted: #a0a6b0; --border: #343841; --accent: #8aa8ff; --ok: #6fcf8f; --ko: #ff8a80;
  --warning-background: #3a2a12; --warning-text: #f3c27a; } }
:root[data-theme="dark"] { color-scheme: dark; --background: #15171b; --surface: #1f2228; --text: #e6e8eb; --muted: #a0a6b0;
  --border: #343841; --accent: #8aa8ff; --ok: #6fcf8f; --ko: #ff8a80; --warning-background: #3a2a12; --warning-text: #f3c27a; }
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
th { background: var(--surface); } tr.retained td { background: color-mix(in srgb, var(--accent) 12%, transparent); }
.chart { overflow-x: auto; margin-top: 8px; } .reading { margin: 4px 0 0; padding-left: 20px; }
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
  (page.planKeys.length ? ' · plan sur le bucket : ' + page.planKeys.map((key) => '<code>' + escapeText(key) + '</code>').join(', ') : '');

function renderNotice() {
  const undecided = page.undecidedFailures;
  const notice = document.getElementById('notice');
  if (undecided.cellCount === 0) { notice.hidden = true; return; }
  notice.textContent = undecided.cellCount + ' cellules en échec sur ' + undecided.failedCellCount +
    ' le sont seulement sur des hypothèses encore indécises (intervalle qui contient le seuil) : ' +
    undecided.byHypotheses.map((group) => group.hypotheses + ' (' + group.cellCount + ')').join(', ') +
    '. Leur verdict peut changer avec plus de passations : la plage tenue et le paramétrage retenu en dépendent.';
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

const departureColor = { field: 'initialCapacity', type: 'ordinal', title: 'Départ', scale: { scheme: 'tableau10' } };
const capacityAxis = { field: 'capacity', type: 'quantitative', title: 'θ réel', scale: { domain: page.capacityDomain } };
const variationFacet = { field: 'variationPercent', type: 'ordinal', title: 'variationPercent', sort: 'descending' };

function bandLayer(low, high) {
  return { data: { values: [{ low, high }] }, mark: { type: 'rect', opacity: 0.12, color: cssColor('--ok') },
    encoding: { y: { field: 'low', type: 'quantitative' }, y2: { field: 'high' } } };
}
function ruleLayer(value) {
  return { data: { values: [{ value }] }, mark: { type: 'rule', strokeDash: [4, 4], color: cssColor('--ko') },
    encoding: { y: { field: 'value', type: 'quantitative' } } };
}

function intervalChart({ cells, valueField, lowField, highField, title, layers = [], filledField }) {
  const tooltip = [
    { field: 'initialCapacity', title: 'Départ' }, { field: 'variationPercent', title: 'variationPercent' },
    { field: 'capacity', title: 'θ' }, { field: 'n', title: 'Passations' }, { field: valueField, title, format: '.3f' },
    { field: lowField, title: 'IC bas', format: '.3f' }, { field: highField, title: 'IC haut', format: '.3f' },
    { field: 'undecidedText', title: 'Indécises' }];
  const fill = filledField
    ? { fill: { condition: { test: 'datum.' + filledField, field: 'initialCapacity', type: 'ordinal', scale: { scheme: 'tableau10' } }, value: 'transparent' } }
    : { fill: departureColor };
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v5.json', config: vegaConfig(),
    data: { values: cells }, facet: { column: variationFacet },
    spec: { width: 380, height: 240, layer: [
      ...layers,
      { mark: { type: 'errorbar', ticks: false, opacity: 0.6 }, encoding: { x: capacityAxis, y: { field: lowField, type: 'quantitative', title }, y2: { field: highField }, color: departureColor } },
      { mark: { type: 'line', opacity: 0.8 }, encoding: { x: capacityAxis, y: { field: valueField, type: 'quantitative' }, color: departureColor } },
      { mark: { type: 'point', size: 30 }, encoding: { x: capacityAxis, y: { field: valueField, type: 'quantitative' }, color: departureColor, tooltip, ...fill } },
    ] },
    resolve: { scale: { y: 'shared' } },
  };
}

function withFlatIntervals(cells) {
  return cells.map((cell) => ({ ...cell,
    undecidedText: cell.undecidedHypotheses.join(', ') || '—',
    biasLow: cell.biasInterval?.[0] ?? null, biasHigh: cell.biasInterval?.[1] ?? null,
    coverageLow: cell.coverageInterval?.[0] ?? null, coverageHigh: cell.coverageInterval?.[1] ?? null,
    slopeLow: cell.slopeInterval?.[0] ?? null, slopeHigh: cell.slopeInterval?.[1] ?? null }));
}

function renderSettingsTable() {
  const rows = page.settings.map((setting) => {
    const failures = setting.failures.length === 0 ? '—'
      : setting.failures.map((failure) => failure.capacity + ' (' + failure.failedHypotheses.join(', ') + ')').join(' · ');
    return '<tr class="' + (setting.key === page.retained.key ? 'retained' : '') + '">' +
      '<td>' + setting.initialCapacity + (setting.isCurrent ? ' <span class="muted">(actuel)</span>' : '') + '</td>' +
      '<td>' + setting.variationPercent + '</td>' +
      '<td class="' + (setting.acceptable ? 'ok' : 'ko') + '">' + (setting.acceptable ? 'oui' : 'non') + '</td>' +
      '<td>' + formatRange(setting.heldRange) + '</td>' +
      '<td>' + (setting.meanSquaredErrorInRange ?? '—') + '</td>' +
      '<td>' + setting.slopeHeld.held + ' / ' + setting.slopeHeld.zone + '</td>' +
      '<td style="white-space:normal">' + failures + '</td></tr>';
  }).join('');
  document.getElementById('settings-table').innerHTML =
    '<thead><tr><th>Départ</th><th>variationPercent</th><th>Acceptable</th><th>Plage tenue</th><th>EQM moyenne (plage)</th><th>H1.5 tenue (zone)</th><th>Cellules en échec (θ, critère)</th></tr></thead><tbody>' + rows + '</tbody>';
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

function renderFailureSummary() {
  const levels = page.summaryByFailureCount;
  const missingAllPassed = levels[0]?.failureCount !== 0
    ? '<h3>' + failureLevelTitle(0, 0) + '</h3><p class="ko">Aucune cellule ne réussit toutes les hypothèses jugées.</p>' : '';
  const levelsHtml = levels.map((level) => {
    const rows = level.groups.flatMap((group) => group.settings.map((setting, index) =>
      '<tr>' + (index === 0 ? '<td rowspan="' + group.settings.length + '">' + (group.failedHypotheses.length ? formatHypotheses(group.failedHypotheses) : '—') +
        ' <span class="muted">(' + group.cellCount + ')</span></td>' : '') +
      '<td>' + setting.initialCapacity + '</td><td>' + setting.variationPercent + '</td>' +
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
          x: { field: 'question', type: 'quantitative', title: 'Question', scale: { domain: [1, numberOfQuestions] } },
          y: { field: 'value', type: 'quantitative', title }, color: departureColor,
          tooltip: [{ field: 'initialCapacity', title: 'Départ' }, { field: 'question', title: 'Question' }, { field: 'value', title, format: '.3f' }] } }] } };
}

function embed(id, spec) { vegaEmbed('#' + id, spec, { actions: false, renderer: 'svg' }); }

function render() {
  const cells = withFlatIntervals(filteredCells());
  embed('chart-bias', intervalChart({ cells, valueField: 'bias', lowField: 'biasLow', highField: 'biasHigh', title: 'Biais (θ̂ − θ)', layers: [bandLayer(-thresholds.bias, thresholds.bias)] }));
  embed('chart-precision', intervalChart({ cells, valueField: 'precisionShare', lowField: 'precisionLowerBound', highField: 'precisionShare', title: 'Part |erreur| < ' + thresholds.precisionError, layers: [ruleLayer(thresholds.precisionShare)] }));
  embed('chart-coverage', intervalChart({ cells, valueField: 'coverage', lowField: 'coverageLow', highField: 'coverageHigh', title: 'Couverture', layers: [bandLayer(thresholds.coverage[0], thresholds.coverage[1])] }));
  embed('chart-ratio', intervalChart({ cells, valueField: 'errorRateRatio', lowField: 'errorRateRatio', highField: 'errorRateRatio', title: 'errorRate / écart-type', layers: [ruleLayer(1)] }));
  const spreads = page.departureSpreads.filter((spread) => variationSelect.value === '' || spread.variationPercent === Number(variationSelect.value));
  embed('chart-spread', { $schema: 'https://vega.github.io/schema/vega-lite/v5.json', config: vegaConfig(), data: { values: spreads },
    facet: { column: variationFacet }, spec: { width: 380, height: 200, layer: [ruleLayer(thresholds.departureSpread),
      { mark: { type: 'bar', color: cssColor('--accent') }, encoding: { x: { field: 'capacity', type: 'ordinal', title: 'θ réel' },
        y: { field: 'spread', type: 'quantitative', title: 'Écart des biais entre départs' }, tooltip: [{ field: 'capacity', title: 'θ' }, { field: 'spread', title: 'Écart', format: '.3f' }] } }] } });
  embed('chart-slope', intervalChart({ cells, valueField: 'slope', lowField: 'slopeLow', highField: 'slopeHigh', title: 'Pente moyenne (questions 1–' + page.slopeQuestions + ')', layers: [ruleLayer(thresholds.slope)], filledField: 'inSlopeZone' }));
  embed('chart-delta', questionChart('meanDeltaByQuestion', 'Pente moyenne Δₜ'));
  embed('chart-absolute-error', questionChart('meanAbsoluteErrorByQuestion', 'Erreur moyenne |θ̂ₜ − θ|'));
}

[departureSelect, variationSelect, capacitySelect].forEach((select) => select.addEventListener('change', render));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
renderNotice();
renderHypothesesTable();
renderFailureSummary();
renderSettingsTable();
renderChecksTable();
render();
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
<p class="notice" id="notice"></p>

<h2>Hypothèses testées</h2>
<ul class="reading">
  <li>Question : un candidat de capacité θ connue passe un test ; θ̂ à la fin du test est-il une bonne estimation de θ ?</li>
  <li>Une cellule est réussie si H1.1, H1.2 et H1.3 (décisives) le sont ; un paramétrage est acceptable si toutes ses cellules sont réussies.</li>
</ul>
<div class="table-wrapper"><table id="hypotheses-table"></table></div>

<h2>Résumé : cellules selon le nombre d'hypothèses en échec</h2>
<ul class="reading">
  <li>Cellule = (départ, variationPercent, θ réel). Hypothèses comptées : celles jugées sur la cellule (H1.5 seulement si |θ − départ| &lt; ${thresholds.slopeMaxStartDistance}).</li>
  <li>H1.4 et H1.5 sont <em>informatives</em> (marquées ⓘ) : comptées ici, mais sans effet sur l'acceptation ni sur le choix du paramétrage.</li>
</ul>
<div id="failure-summary"></div>

<div class="filters">
  <label>Départ<select id="filter-departure"><option value="">Tous</option></select></label>
  <label>variationPercent<select id="filter-variation"><option value="">Tous</option></select></label>
  <label>θ pour les courbes par question<select id="filter-capacity"></select></label>
</div>

<h2>Synthèse</h2>
<p id="retained"></p>
<div class="table-wrapper"><table id="settings-table"></table></div>

<h2>Contrôles préalables</h2>
<div class="table-wrapper"><table id="checks-table"></table></div>

<h2>I1. Biais (H1.1)</h2>
<ul class="reading"><li>Biais moyen et IC selon θ ; H1.1 réussie si l'IC reste dans la bande ±${thresholds.bias}.</li></ul>
<div class="chart" id="chart-bias"></div>

<h2>I2. Erreur (H1.2)</h2>
<ul class="reading"><li>Points et trait : part observée des |θ̂ − θ| &lt; ${thresholds.precisionError} ; barre : de la borne basse unilatérale jusqu'à la part observée.</li>
<li>H1.2 réussie si le bas de la barre est au-dessus de la ligne à ${thresholds.precisionShare * 100} %.</li></ul>
<div class="chart" id="chart-precision"></div>

<h2>I3. Calibration de errorRate (H1.3)</h2>
<ul class="reading"><li>Couverture de θ̂ ± ${thresholds.coverageMultiplier} × errorRate, avec IC ; H1.3 réussie si l'IC reste dans la bande ${thresholds.coverage[0] * 100}–${thresholds.coverage[1] * 100} %.</li>
<li>Rapport errorRate moyen / écart-type de θ̂ : 1 si errorRate est juste, &lt; 1 s'il sous-estime l'incertitude.</li></ul>
<div class="chart" id="chart-coverage"></div>
<div class="chart" id="chart-ratio"></div>

<h2>I4. Effet du départ (H1.4, informative)</h2>
<ul class="reading"><li>Écart, entre les départs, des biais moyens ; lecture : ≤ ${thresholds.departureSpread}.</li></ul>
<div class="chart" id="chart-spread"></div>

<h2>I5. Pente initiale (H1.5, informative)</h2>
<ul class="reading"><li>Pente moyenne de θ̂ sur les questions 1 à ${slopeQuestions}, avec IC ; ligne à c = ${thresholds.slope}.</li>
<li>Couleur = départ. <strong>Cercle plein</strong> : |θ − départ| &lt; ${thresholds.slopeMaxStartDistance}, H1.5 jugée ; <strong>cercle creux</strong> : hors zone, pente tracée pour information, sans verdict.</li></ul>
<div class="chart" id="chart-slope"></div>

<h2>Évolution au fil des questions</h2>
<ul class="reading"><li>Pour le θ choisi dans les filtres : pente moyenne Δₜ et erreur moyenne |θ̂ₜ − θ| après chaque question.</li></ul>
<div class="chart" id="chart-delta"></div>
<div class="chart" id="chart-absolute-error"></div>

<script type="application/json" id="results-data">${toEmbeddedJson(pageData)}</script>
<script>${CLIENT_SCRIPT}</script>
</body>
</html>
`;
}
