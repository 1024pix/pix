const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const TYPE_LABELS = { simulation: 'Simulation', analysis: 'Analyse' };

const STYLE = `
:root { --background: #ffffff; --surface: #f4f5f7; --text: #1d2129; --muted: #5f6672; --border: #d9dce1;
  --accent: #2f5bd3; --warning-background: #fff4e5; --warning-text: #8a4b00; --ok: #1f7a3d; --ko: #b42318; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { color-scheme: dark; --background: #15171b;
  --surface: #1f2228; --text: #e6e8eb; --muted: #a0a6b0; --border: #343841; --accent: #8aa8ff;
  --warning-background: #3a2a12; --warning-text: #f3c27a; --ok: #6fcf8f; --ko: #ff8a80; } }
:root[data-theme="dark"] { color-scheme: dark; --background: #15171b; --surface: #1f2228; --text: #e6e8eb;
  --muted: #a0a6b0; --border: #343841; --accent: #8aa8ff; --warning-background: #3a2a12; --warning-text: #f3c27a;
  --ok: #6fcf8f; --ko: #ff8a80; }
body { background: var(--background); color: var(--text); font: 14px/1.5 system-ui, sans-serif; margin: 0;
  padding-inline: max(16px, 3vw); padding-block: 24px; }
h1 { font-size: 1.4rem; margin: 0 0 4px; } h2 { font-size: 1.1rem; margin: 28px 0 8px; }
.muted { color: var(--muted); }
.filters { display: flex; flex-wrap: wrap; gap: 12px; margin: 16px 0; }
.filters label { display: flex; flex-direction: column; font-size: 0.85rem; color: var(--muted); }
select { font: inherit; padding: 4px 8px; }
.table-wrapper { overflow-x: auto; border: 1px solid var(--border); border-radius: 6px; }
table { border-collapse: collapse; width: 100%; }
th, td { padding: 6px 10px; border-bottom: 1px solid var(--border); text-align: left; vertical-align: top; }
th { background: var(--surface); font-weight: 600; white-space: nowrap; }
tr:target { outline: 2px solid var(--accent); outline-offset: -2px; }
code { font-size: 0.85em; } a { color: var(--accent); }
.status-terminee { color: var(--ok); } .status-interrompue { color: var(--ko); }
.inconsistencies { background: var(--warning-background); color: var(--warning-text); border-radius: 6px;
  padding: 8px 12px 8px 28px; }
`;

const FILTER_SCRIPT = `
const filterSelects = document.querySelectorAll('select[data-filter]');
function applyFilters() {
  const activeFilters = [...filterSelects].filter((select) => select.value !== '');
  document.querySelectorAll('tbody tr').forEach((row) => {
    row.hidden = !activeFilters.every((select) => row.dataset[select.dataset.filter].split('|').includes(select.value));
  });
}
filterSelects.forEach((select) => select.addEventListener('change', applyFilters));
`;

/**
 * @param {unknown} value
 * @returns {string} text safe to put in HTML
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

/**
 * @param {object} report
 * @returns {string} JSON safe to embed in a `<script>` element
 */
export function toEmbeddedJson(report) {
  return JSON.stringify(report).replaceAll('<', '\\u003c');
}

function shortenId(runId) {
  return runId.slice(0, 8);
}

function renderRunLink(runId) {
  return `<a href="#run-${escapeHtml(runId)}" title="${escapeHtml(runId)}"><code>${escapeHtml(shortenId(runId))}</code></a>`;
}

function renderLinkList(label, runIds) {
  const presentRunIds = runIds.filter((runId) => runId !== null && runId !== undefined);
  return presentRunIds.length === 0
    ? ''
    : `<div>${escapeHtml(label)} : ${presentRunIds.map(renderRunLink).join(', ')}</div>`;
}

function renderSimulationLinks({ links }) {
  return [
    renderLinkList('vient de l’analyse', [links.fromAnalysisId]),
    renderLinkList('réutilise', links.reusedSimulationIds ?? []),
    renderLinkList('réutilisé par', links.reusedBySimulationIds ?? []),
    renderLinkList('lu par', links.readByAnalysisIds),
  ].join('');
}

function renderAnalysisLinks({ links }) {
  return [
    renderLinkList('lit', links.simulationIds),
    renderLinkList('référence', [links.referenceAnalysisId]),
    renderLinkList('a déclenché', links.triggeredSimulationIds),
    renderLinkList('sert de référence à', links.referencedByAnalysisIds),
  ].join('');
}

function toRunView(run) {
  const isSimulation = run.type === 'simulation';
  return {
    planNames: isSimulation ? [run.planName] : run.planNames,
    planKeys: (isSimulation ? [run.planKey] : run.planKeys).filter((planKey) => planKey),
    versionIds: isSimulation ? [run.versionId] : run.versionIds,
    volume: isSimulation ? `${run.numberOfPassations} passations` : '',
    links: isSimulation ? renderSimulationLinks(run) : renderAnalysisLinks(run),
  };
}

function renderRunRow(run) {
  const runView = toRunView(run);
  return `<tr id="run-${escapeHtml(run.id)}" data-type="${escapeHtml(run.type)}" data-status="${escapeHtml(run.status)}" data-plan="${escapeHtml(runView.planNames.join('|'))}">
<td>${renderRunLink(run.id)}</td>
<td>${escapeHtml(TYPE_LABELS[run.type])}<div class="muted">${escapeHtml(run.kind)}</div></td>
<td>${escapeHtml(runView.planNames.join(', '))}${runView.planKeys.length === 0 ? '' : `<div class="muted"><code>${escapeHtml(runView.planKeys.join(', '))}</code></div>`}</td>
<td>${escapeHtml(runView.versionIds.join(', '))}</td>
<td>${escapeHtml(run.startedAt)}<div class="muted">${escapeHtml(run.endedAt ?? '')}</div></td>
<td class="status-${escapeHtml(run.status)}">${escapeHtml(run.status)}</td>
<td>${escapeHtml(runView.volume)}</td>
<td>${runView.links}</td>
</tr>`;
}

function renderFilter({ label, filterName, values }) {
  const options = values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('');
  return `<label>${escapeHtml(label)}<select data-filter="${filterName}"><option value="">Tous</option>${options}</select></label>`;
}

function renderInconsistencies(inconsistencies) {
  if (inconsistencies.length === 0) {
    return '<p class="muted">Aucune incohérence.</p>';
  }
  const items = inconsistencies
    .map(({ runId, message }) => `<li>${renderRunLink(runId)} : ${escapeHtml(message)}</li>`)
    .join('');
  return `<ul class="inconsistencies">${items}</ul>`;
}

function collectFilterValues(runs) {
  return {
    types: [...new Set(runs.map((run) => run.type))].toSorted(),
    statuses: [...new Set(runs.map((run) => run.status))].toSorted(),
    planNames: [...new Set(runs.flatMap((run) => toRunView(run).planNames))].toSorted(),
  };
}

/**
 * Page `rapport/index.html`: one self-contained file, report JSON embedded.
 * @param {{ generatedAt: string, simulations: object[], analyses: object[], inconsistencies: object[] }} report
 * @returns {string}
 */
export function renderReportHtml(report) {
  const runs = [...report.simulations, ...report.analyses].toSorted((firstRun, secondRun) =>
    secondRun.startedAt.localeCompare(firstRun.startedAt),
  );
  const filterValues = collectFilterValues(runs);
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rapport des simulations</title>
<style>${STYLE}</style>
</head>
<body>
<h1>Rapport des simulations</h1>
<p class="muted">Généré le ${escapeHtml(report.generatedAt)} · ${report.simulations.length} lancements de simulation · ${report.analyses.length} lancements d’analyse</p>
<h2>Incohérences</h2>
${renderInconsistencies(report.inconsistencies)}
<h2>Lancements</h2>
<div class="filters">
${renderFilter({ label: 'Plan', filterName: 'plan', values: filterValues.planNames })}
${renderFilter({ label: 'Type', filterName: 'type', values: filterValues.types })}
${renderFilter({ label: 'Statut', filterName: 'status', values: filterValues.statuses })}
</div>
<div class="table-wrapper">
<table>
<thead><tr><th>UUID</th><th>Type</th><th>Plan</th><th>Version</th><th>Début / fin</th><th>Statut</th><th>Volume</th><th>Liens</th></tr></thead>
<tbody>
${runs.map(renderRunRow).join('\n')}
</tbody>
</table>
</div>
<script type="application/json" id="report-data">${toEmbeddedJson(report)}</script>
<script>${FILTER_SCRIPT}</script>
</body>
</html>
`;
}
