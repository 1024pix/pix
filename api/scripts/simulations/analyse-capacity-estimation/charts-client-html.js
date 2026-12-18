// Charts of the family 2 and 3 pages, in the browser: drawn when their tab opens, enlarged on click (as on the family 1
// page), exported as PNG or SVG from the menu of each chart.

/**
 * Dialog where a chart is enlarged, with its title and its reading keys.
 */
export const CHART_DIALOG_HTML = `<dialog class="chart-dialog" id="chart-dialog">
  <div class="dialog-header"><strong id="dialog-title"></strong><button type="button" id="dialog-close">Fermer</button></div>
  <div id="dialog-chart"></div>
  <p class="caption" id="dialog-caption"></p>
</dialog>`;

/**
 * Script of the page: tabs, charts drawn lazily, enlargement, tooltip and export.
 * Expects the specifications in `#charts-data` and a `.chart` element per chart, with `data-title` and a `#key-<id>`.
 */
export const CHARTS_CLIENT_SCRIPT = String.raw`
const tabs = [...document.querySelectorAll('[data-tab]')];
const drawn = new Set();
// views of the drawn charts, to give the enlarged chart the values of their drop-down lists
const viewsById = new Map();
const charts = JSON.parse(document.getElementById('charts-data').textContent);
const specsById = Object.fromEntries(charts.map(({ id, spec }) => [id, { $schema: 'https://vega.github.io/schema/vega-lite/v5.json', ...spec }]));

function cssColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// colours of the page theme (light or dark), as on the family 1 page: texts of axes and legends readable on both
function vegaConfig() {
  const text = cssColor('--text'); const muted = cssColor('--muted'); const border = cssColor('--border');
  return { background: null, font: 'system-ui, sans-serif',
    axis: { labelColor: muted, titleColor: text, gridColor: border, domainColor: border, tickColor: border },
    legend: { labelColor: muted, titleColor: text }, title: { color: text }, view: { stroke: border } };
}

// export only, in French; the file is named after the chart
function embedOptions(id) {
  return {
    renderer: 'svg',
    config: vegaConfig(),
    downloadFileName: id,
    actions: { export: true, source: false, compiled: false, editor: false },
    i18n: { PNG_ACTION: 'Exporter en PNG', SVG_ACTION: 'Exporter en SVG' },
  };
}

function drawCharts() {
  for (const { id } of charts) {
    if (!drawn.has(id)) {
      drawn.add(id);
      vegaEmbed('#' + id, specsById[id], embedOptions(id))
        .then((result) => viewsById.set(id, result.view))
        .catch((error) => { document.getElementById(id).textContent = 'Graphique non affiché : ' + error.message; });
    }
  }
}

// theme changed: charts drawn again with its colours
function redrawCharts() {
  drawn.clear();
  if (!document.getElementById('tab-charts').hidden) drawCharts();
}

function showTab(tab) {
  for (const button of tabs) button.setAttribute('aria-selected', String(button.dataset.tab === tab));
  for (const panel of document.querySelectorAll('.tab-panel')) panel.hidden = panel.id !== 'tab-' + tab;
  if (tab === 'charts') drawCharts();
}

function enlargedSpec(spec) {
  const width = Math.max(380, Math.floor(window.innerWidth * 0.9 - 200));
  const height = Math.max(240, Math.floor(window.innerHeight * 0.6));
  return { ...spec, width, height };
}

// a modal dialog is drawn above the whole page: the Vega tooltip, attached to <body>, must move into it to stay visible
function moveTooltipTo(container) {
  const tooltipElement = document.getElementById('vg-tooltip-element');
  if (tooltipElement && tooltipElement.parentElement !== container) container.appendChild(tooltipElement);
}

// values chosen in the drop-down lists of a chart, set on another view of the same chart
function copyFilterValues(sourceView, targetView, params) {
  if (!sourceView) return;
  for (const { name } of params) targetView.signal(name, sourceView.signal(name));
  targetView.runAsync();
}

const chartDialog = document.getElementById('chart-dialog');
function openChart(id) {
  const chart = document.getElementById(id);
  document.getElementById('dialog-title').textContent = chart.dataset.title || '';
  document.getElementById('dialog-caption').textContent = document.getElementById('key-' + id)?.textContent.replace(/\s+/g, ' ').trim() ?? '';
  chartDialog.showModal();
  vegaEmbed('#dialog-chart', enlargedSpec(specsById[id]), embedOptions(id)).then((result) => {
    copyFilterValues(viewsById.get(id), result.view, specsById[id].params ?? []);
    moveTooltipTo(chartDialog);
  });
}

for (const button of tabs) button.addEventListener('click', () => showTab(button.dataset.tab));
document.querySelectorAll('.chart').forEach((chart) =>
  chart.addEventListener('click', (event) => {
    // the export menu opens without enlarging the chart,
    // nor do the drop-down lists that filter it
    if (!event.target.closest('details, .vega-actions, .vega-bindings')) openChart(chart.id);
  }),
);
chartDialog.addEventListener('close', () => moveTooltipTo(document.body));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawCharts);
document.getElementById('dialog-close').addEventListener('click', () => chartDialog.close());
chartDialog.addEventListener('click', (event) => { if (event.target === chartDialog) chartDialog.close(); });
showTab('summary');
`;
