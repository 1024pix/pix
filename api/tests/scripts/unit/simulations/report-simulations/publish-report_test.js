import { expect } from 'chai';

import {
  isManifestKey,
  publishReport,
  REPORT_KEYS,
} from '../../../../../scripts/simulations/report-simulations/publish-report.js';
import { buildAnalysisManifest, buildSimulationManifest } from '../../../../../scripts/simulations/shared/manifests.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { createFakeS3 } from '../helpers/fake-s3.js';

const SIMULATION_MANIFEST = buildSimulationManifest({
  simulationId: 'sim-1',
  kind: 'essai',
  planName: 'famille-1',
  planHash: 'hash-1',
  versionId: 23,
  from: 0,
  to: 10,
  numberOfCells: 3,
  startedAt: '2026-12-02T10:00:00.000Z',
});
const ANALYSIS_MANIFEST = buildAnalysisManifest({
  analysisId: 'ana-1',
  stage: 'intermediaire',
  simulationIds: ['sim-1', 'sim-absent'],
  thresholds: {},
  startedAt: '2026-12-02T11:00:00.000Z',
});

describe('Unit | Scripts | Simulations | report-simulations | publish-report', function () {
  describe('#isManifestKey', function () {
    it('recognizes the manifests of runs, and nothing else', function () {
      expect(isManifestKey('simulations/sim-1/manifest.json')).to.be.true;
      expect(isManifestKey('analyses/ana-1/manifest.json')).to.be.true;
      expect(isManifestKey('simulations/sim-1/plan.json')).to.be.false;
      expect(isManifestKey('simulations/sim-1/passations/manifest.json')).to.be.false;
      expect(isManifestKey('rapport/index.json')).to.be.false;
    });
  });

  describe('#publishReport', function () {
    it('builds the report from the manifests on the bucket and deposits JSON and HTML', async function () {
      const fakeS3 = createFakeS3();
      const storage = createSimulationStorage({ configuration: {}, dependencies: fakeS3.dependencies });
      await storage.uploadJson({ key: 'simulations/sim-1/manifest.json', value: SIMULATION_MANIFEST });
      await storage.uploadJson({ key: 'simulations/sim-1/plan.json', value: { name: 'famille-1' } });
      await storage.uploadJsonLinesGzip({ key: 'simulations/sim-1/passations/a.jsonl.gz', records: [{}] });
      await storage.uploadJson({ key: 'analyses/ana-1/manifest.json', value: ANALYSIS_MANIFEST });

      const report = await publishReport({ storage, now: () => '2026-12-02T12:00:00.000Z' });

      expect(report.generatedAt).to.equal('2026-12-02T12:00:00.000Z');
      expect(report.simulations.map(({ id }) => id)).to.deep.equal(['sim-1']);
      expect(report.analyses.map(({ id }) => id)).to.deep.equal(['ana-1']);
      expect(report.inconsistencies.map(({ kind }) => kind)).to.deep.equal(['lancement-absent']);
      expect(await storage.readJson({ key: REPORT_KEYS.json })).to.deep.equal(report);
      const page = fakeS3.objects.get(REPORT_KEYS.html);
      expect(page.contentType).to.equal('text/html; charset=utf-8');
      expect(page.body.toString()).to.contain('id="run-sim-1"');
    });

    it('deposits an empty report when there is no run yet', async function () {
      const storage = createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });

      const report = await publishReport({ storage, now: () => '2026-12-02T12:00:00.000Z' });

      expect(report).to.deep.include({ simulations: [], analyses: [], inconsistencies: [] });
    });
  });
});
