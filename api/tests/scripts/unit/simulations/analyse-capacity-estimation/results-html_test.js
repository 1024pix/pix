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

      expect(html).to.contain('bande verte ±0.25');
      expect(html).to.contain('90–98 %');
      expect(html).to.contain('questions 1 à 10');
    });

    it('has five tabs, reading keys before each chart and a dialog to enlarge them', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html.match(/<section class="tab-panel" id="tab-[a-z]+"/g)).to.deep.equal([
        '<section class="tab-panel" id="tab-summary"',
        '<section class="tab-panel" id="tab-synthesis"',
        '<section class="tab-panel" id="tab-failures"',
        '<section class="tab-panel" id="tab-exposure"',
        '<section class="tab-panel" id="tab-charts"',
      ]);
      expect(html).to.contain('id="fixed-table"').and.to.contain('id="varying-table"');
      expect(html.indexOf('id="indicators-table"')).to.be.within(
        html.indexOf('id="hypotheses-table"'),
        html.indexOf('id="tab-synthesis"'),
      );
      expect(html).to.contain('id="exposure-section"');
      expect(html).to.contain('<dialog class="chart-dialog" id="chart-dialog">');
      const chartIds = [...html.matchAll(/<div class="chart" id="(chart-[a-z-]+)" data-title="/g)].map(
        ([, chartId]) => chartId,
      );
      expect(chartIds).to.have.lengthOf(9);
      chartIds.forEach((chartId) => {
        expect(html.indexOf(`id="key-${chartId}"`)).to.be.within(0, html.indexOf(`id="${chartId}"`));
      });
      expect(html).to.contain('<strong>Triangle</strong>');
      expect(html).not.to.contain('cercle creux');
    });

    it('gives a client script that compiles', function () {
      const html = renderResultsHtml(PAGE_DATA);
      const clientScript = html.slice(html.lastIndexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));

      expect(() => new Function(clientScript)).not.to.throw();
    });

    it('labels in the tooltips only the bar ends that are interval bounds', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.contain("boundTitles: ['Borne basse unilatérale', null]");
      expect(html).to.contain(
        "title: 'errorRate / écart-type de θ̂ (1 = juste)', layers: [ruleLayer(1)], boundTitles: [null, null]",
      );
    });

    it('exports the charts as PNG or SVG, without enlarging them when the menu opens', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.contain('actions: { export: true, source: false, compiled: false, editor: false }');
      expect(html).to.contain("if (!event.target.closest('details, .vega-actions')) openChart(chart.id);");
    });

    it('highlights the retained setting in its tables, readable in the light and dark themes', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.contain('function isRetainedSetting(');
      expect(html).to.contain('<span class="retained-badge">retenu</span>');
      expect(html).to.contain('tr.retained td { background: var(--retained-background); color: var(--text); }');
    });

    it('titles the legends and the axes with their unit', function () {
      const html = renderResultsHtml(PAGE_DATA);

      expect(html).to.contain("title: 'Départ (capacité de départ du test)'");
      expect(html).to.contain("title: 'Biais θ̂ − θ (en unités de θ)'");
    });
  });
});
