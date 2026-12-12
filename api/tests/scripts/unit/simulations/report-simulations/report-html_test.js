import { expect } from 'chai';

import { buildReport } from '../../../../../scripts/simulations/report-simulations/report.js';
import {
  escapeHtml,
  renderReportHtml,
  toEmbeddedJson,
} from '../../../../../scripts/simulations/report-simulations/report-html.js';
import { buildAnalysisManifest, buildSimulationManifest } from '../../../../../scripts/simulations/shared/manifests.js';

const SIMULATION = buildSimulationManifest({
  simulationId: '11111111-aaaa-bbbb-cccc-000000000000',
  kind: 'temps-1',
  planName: 'famille-1',
  planHash: 'hash-1',
  planKey: 'plans/famille-1.json',
  versionId: 12,
  from: 0,
  to: 200,
  numberOfCells: 290,
  startedAt: '2026-12-01T08:00:00.000Z',
});
const ANALYSIS = buildAnalysisManifest({
  analysisId: '22222222-aaaa-bbbb-cccc-000000000000',
  stage: 'intermediaire',
  simulationIds: [SIMULATION.simulationId, 'missing-run'],
  thresholds: {},
  startedAt: '2026-12-01T09:00:00.000Z',
});
const REPORT = buildReport([SIMULATION, ANALYSIS], '2026-12-01T10:00:00.000Z');

function extractEmbeddedJson(html) {
  return html.match(/<script type="application\/json" id="report-data">(.*?)<\/script>/s)[1];
}

describe('Unit | Scripts | Simulations | report-simulations | report-html', function () {
  describe('#escapeHtml', function () {
    it('escapes HTML special characters', function () {
      expect(escapeHtml(`<a href="x">'&'</a>`)).to.equal('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
      expect(escapeHtml(null)).to.equal('');
    });
  });

  describe('#toEmbeddedJson', function () {
    it('cannot close the script element', function () {
      const embeddedJson = toEmbeddedJson({ planName: '</script><script>alert(1)</script>' });

      expect(embeddedJson).not.to.contain('</script>');
      expect(JSON.parse(embeddedJson).planName).to.equal('</script><script>alert(1)</script>');
    });
  });

  describe('#renderReportHtml', function () {
    it('renders one row per run, with an anchor per UUID', function () {
      const html = renderReportHtml(REPORT);

      expect(html).to.contain('<title>Rapport des simulations</title>');
      expect(html).to.contain(`id="run-${SIMULATION.simulationId}"`);
      expect(html).to.contain(`id="run-${ANALYSIS.analysisId}"`);
      expect(html).to.contain(`href="#run-${SIMULATION.simulationId}"`);
    });

    it('shows the key of the plan on the bucket, for the simulation and for the analysis that reads it', function () {
      const html = renderReportHtml(REPORT);

      expect(html.match(/<code>plans\/famille-1\.json<\/code>/g)).to.have.lengthOf(2);
    });

    it('lists the inconsistencies', function () {
      expect(renderReportHtml(REPORT)).to.contain('missing-run');
    });

    it('embeds the report JSON', function () {
      expect(JSON.parse(extractEmbeddedJson(renderReportHtml(REPORT)))).to.deep.equal(REPORT);
    });

    it('escapes values coming from manifests', function () {
      const hostileReport = buildReport(
        [{ ...SIMULATION, planName: '<img src=x onerror=alert(1)>' }],
        '2026-12-01T10:00:00.000Z',
      );

      const html = renderReportHtml(hostileReport);

      expect(html).not.to.contain('<img src=x');
      expect(html).to.contain('&lt;img src=x onerror=alert(1)&gt;');
    });
  });
});
