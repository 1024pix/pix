import { expect } from 'chai';

import {
  buildAnalysisKeys,
  completeAnalysisRun,
  readRunPassations,
  readSimulationManifests,
  startAnalysisRun,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-run.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { createFakeS3 } from '../helpers/fake-s3.js';

function buildStorage() {
  return createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });
}

async function collect(asyncIterable) {
  const items = [];
  for await (const item of asyncIterable) {
    items.push(item);
  }
  return items;
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | analysis-run', function () {
  describe('#buildAnalysisKeys', function () {
    it('places every file of an analysis under its UUID', function () {
      expect(buildAnalysisKeys('ana-1')).to.deep.equal({
        prefix: 'analyses/ana-1/',
        manifest: 'analyses/ana-1/manifest.json',
        preliminaryChecks: 'analyses/ana-1/controles-prealables.json',
        cellsToComplete: 'analyses/ana-1/cellules-a-completer.json',
        referenceCellsToComplete: 'analyses/ana-1/cellules-famille-1-a-completer.json',
        results: 'analyses/ana-1/resultats.json',
        resultsPage: 'analyses/ana-1/rapport.html',
      });
    });
  });

  describe('#readSimulationManifests', function () {
    it('reads the manifests of the runs, and names a missing run', async function () {
      const storage = buildStorage();
      await storage.uploadJson({ key: 'simulations/sim-1/manifest.json', value: { simulationId: 'sim-1' } });

      expect(await readSimulationManifests({ storage, simulationIds: ['sim-1'] })).to.deep.equal([
        { simulationId: 'sim-1' },
      ]);
      await expect(readSimulationManifests({ storage, simulationIds: ['sim-1', 'sim-absent'] })).to.be.rejectedWith(
        'Simulation run sim-absent not found on the bucket',
      );
    });
  });

  describe('#readRunPassations', function () {
    it('streams every passation of every run, file after file', async function () {
      const storage = buildStorage();
      await storage.uploadJsonLinesGzip({
        key: 'simulations/sim-1/passations/b.jsonl.gz',
        records: [{ id: 'sim-1-b' }],
      });
      await storage.uploadJsonLinesGzip({
        key: 'simulations/sim-1/passations/a.jsonl.gz',
        records: [{ id: 'sim-1-a1' }, { id: 'sim-1-a2' }],
      });
      await storage.uploadJsonLinesGzip({
        key: 'simulations/sim-2/passations/a.jsonl.gz',
        records: [{ id: 'sim-2-a' }],
      });
      await storage.uploadJsonLinesGzip({
        key: 'simulations/sim-3/passations/a.jsonl.gz',
        records: [{ id: 'sim-3-a' }],
      });

      const passations = await collect(readRunPassations({ storage, simulationIds: ['sim-1', 'sim-2'] }));

      expect(passations.map(({ id }) => id)).to.deep.equal(['sim-1-a1', 'sim-1-a2', 'sim-1-b', 'sim-2-a']);
    });
  });

  describe('#startAnalysisRun and #completeAnalysisRun', function () {
    it('deposits an in-progress manifest, then the final one', async function () {
      const storage = buildStorage();
      let tick = 0;
      const now = () => `2026-12-02T12:00:0${tick++}.000Z`;

      const manifest = await startAnalysisRun({
        storage,
        now,
        generateId: () => 'ana-1',
        stage: 'intermediaire',
        simulationIds: ['sim-1'],
        thresholds: {},
      });
      const finalManifest = await completeAnalysisRun({
        storage,
        now,
        manifest,
        status: 'terminee',
        outputs: { files: ['analyses/ana-1/controles-prealables.json'] },
      });

      expect(manifest).to.deep.include({
        analysisId: 'ana-1',
        status: 'en-cours',
        startedAt: '2026-12-02T12:00:00.000Z',
      });
      expect(finalManifest).to.deep.include({ status: 'terminee', endedAt: '2026-12-02T12:00:01.000Z' });
      expect(finalManifest.outputs.files).to.deep.equal(['analyses/ana-1/controles-prealables.json']);
      expect(await storage.readJson({ key: 'analyses/ana-1/manifest.json' })).to.deep.equal(finalManifest);
    });
  });
});
