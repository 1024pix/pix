import { expect } from 'chai';

import {
  renderResultsHtml,
  toEmbeddedJson,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/results-html.js';
import { THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

const PAGE_DATA = {
  analysisId: 'ana-1',
  thresholds: THRESHOLDS,
  slopeQuestions: 10,
  cells: [{ cellKey: 'capacity=0', note: '</script><script>alert(1)</script>' }],
};

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | results-html', function () {
  describe('#toEmbeddedJson', function () {
    it('escapes "<" so that the data cannot close its script element', function () {
      const embeddedJson = toEmbeddedJson({ text: '</script>' });

      expect(embeddedJson).not.to.contain('<');
      expect(JSON.parse(embeddedJson)).to.deep.equal({ text: '</script>' });
    });
  });

  describe('#renderResultsHtml', function () {
    it('gives a self-contained page with the data embedded and pinned chart libraries', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.match(/^<!doctype html>/);
      expect(html).to.contain('<script type="application/json" id="results-data">');
      expect(html).to.contain('"analysisId":"ana-1"');
      expect(html).to.contain('https://cdn.jsdelivr.net/npm/vega-lite@5.21.0');
      expect(html.match(/<\/script>/g)).to.have.lengthOf(5);
    });

    it('shows the thresholds used in the reading notes', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.contain('bande ±0.25');
      expect(html).to.contain('90–98 %');
      expect(html).to.contain('questions 1 à 10');
    });

    it('has the exposure section, a caption under each chart and a dialog to enlarge them', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.contain('id="exposure-section"');
      expect(html).to.contain('<dialog class="chart-dialog" id="chart-dialog">');
      expect(html.match(/<div class="chart" id="chart-[a-z-]+" data-title="/g)).to.have.lengthOf(8);
      expect(html.match(/<div class="chart"[^>]*><\/div>\n<p class="caption">/g)).to.have.lengthOf(8);
      expect(html).to.contain('<strong>triangle</strong>');
      expect(html).not.to.contain('cercle creux');
    });
  });
});
