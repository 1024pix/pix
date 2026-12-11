import { formatNumber, toPageConfiguration } from './results-page.js';

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderTable(headers, rows) {
  const head = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('');
  const body = rows.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('\n');
  return `<div class="table-wrapper"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderReading(items) {
  return `<ul class="reading">${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
}

/**
 * Setting of a cell or a decision, in plain words: `départ -3, variationPercent 0,5`.
 * @param {{ initialCapacity: number, variationPercent: number }} setting
 * @returns {string}
 */
export function formatSetting({ initialCapacity, variationPercent }) {
  return `départ ${formatNumber(initialCapacity)}, variationPercent ${formatNumber(variationPercent)}`;
}

/**
 * Fixed and varying parameters of the simulation, for the summary tab of the family 2 and 3 pages (as on the family 1 page).
 * @param {object|null|undefined} configuration - `configuration` of `resultats.json`, see `buildSimulationConfiguration`
 * @param {{ omittedFixedSettings?: string[], varyingReading?: string }} [options] - fixed settings not shown (set elsewhere)
 * @returns {string} HTML
 */
export function renderRunParameterTables(
  configuration,
  { omittedFixedSettings = [], varyingReading = 'Une cellule = une combinaison de ces valeurs.' } = {},
) {
  const pageConfiguration = toPageConfiguration(
    configuration && {
      ...configuration,
      fixed: Object.fromEntries(
        Object.entries(configuration.fixed).filter(([name]) => !omittedFixedSettings.includes(name)),
      ),
    },
  );
  if (!pageConfiguration) {
    return '<p class="muted">Configuration de la simulation non disponible : régénérer la page avec render-results-page.js.</p>';
  }
  return `<h2>Paramètres fixes</h2>
${renderReading(['Réglages communs à toutes les cellules : configuration de la version, remplacée par le plan de simulation.'])}
${renderTable(
  ['Paramètre', 'Valeur'],
  pageConfiguration.fixed.map(({ label, value }) => [escapeHtml(label), `<strong>${escapeHtml(value)}</strong>`]),
)}

<h2>Paramètres qui varient</h2>
${renderReading([escapeHtml(varyingReading)])}
${renderTable(
  ['Paramètre', 'Valeurs', 'Nombre'],
  [
    ...pageConfiguration.varying.map(({ label, text, count }) => [escapeHtml(label), escapeHtml(text), String(count)]),
    ['<strong>Cellules</strong> (produit des valeurs)', '', `<strong>${pageConfiguration.numberOfCells}</strong>`],
  ],
)}`;
}
