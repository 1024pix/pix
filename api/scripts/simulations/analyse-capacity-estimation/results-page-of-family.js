import { renderFamily2ResultsHtml } from './family-2-results-html.js';
import { renderFamily3ResultsHtml } from './family-3-results-html.js';
import { renderResultsHtml } from './results-html.js';
import { buildResultsPageData } from './results-page.js';

/**
 * Results page of an analysis, chosen from its results: families 2 and 3 record their `family`, family 1 does not.
 * @param {{ results: object, preliminaryChecks: object|null, generatedAt: string }} params
 * @returns {string}
 */
export function renderResultsPageOfFamily({ results, preliminaryChecks, generatedAt }) {
  if (results.family === 'famille-3') {
    return renderFamily3ResultsHtml({ results, preliminaryChecks, generatedAt });
  }
  if (results.family === 'famille-2') {
    return renderFamily2ResultsHtml({ results, preliminaryChecks, generatedAt });
  }
  return renderResultsHtml(buildResultsPageData({ results, preliminaryChecks, generatedAt }));
}
