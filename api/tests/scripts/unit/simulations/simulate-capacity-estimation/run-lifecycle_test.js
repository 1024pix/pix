import { expect } from 'chai';

import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import {
  buildBatchKey,
  planBatches,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-files.js';
import {
  computePlanHash,
  resumeSimulationRun,
  runBatches,
  startSimulationRun,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/run-lifecycle.js';
import { createFakeS3 } from '../helpers/fake-s3.js';

const MANIFEST_FIELDS = {
  kind: 'temps-1',
  planName: 'famille-1',
  planHash: 'hash-1',
  versionId: 23,
  from: 0,
  to: 4,
  numberOfCells: 2,
};
const CELLS = [{ capacity: -1 }, { capacity: 1 }];

function buildClock() {
  let tick = 0;
  return () => `2026-12-02T10:00:0${tick++}.000Z`;
}

function buildContext() {
  const fakeS3 = createFakeS3();
  const storage = createSimulationStorage({ configuration: {}, dependencies: fakeS3.dependencies });
  return { fakeS3, storage, now: buildClock(), generateId: () => 'sim-1' };
}

async function* generateRecords(batch) {
  for (let passationIndex = batch.from; passationIndex < batch.to; passationIndex++) {
    yield { cell: batch.cell, passationIndex };
  }
}

function generateRecordsFailingOn(failingBatch) {
  return async function* (batch) {
    yield* generateRecords({ ...batch, to: batch.from + 1 });
    if (batch.cellKey === failingBatch.cellKey && batch.from === failingBatch.from) {
      throw new Error('container stopped');
    }
    yield* generateRecords({ ...batch, from: batch.from + 1 });
  };
}

async function collect(asyncIterable) {
  const items = [];
  for await (const item of asyncIterable) {
    items.push(item);
  }
  return items;
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | run-lifecycle', function () {
  describe('#computePlanHash', function () {
    it('gives the SHA-256 of the plan text', function () {
      expect(computePlanHash('{"name":"famille-1"}')).to.match(/^[0-9a-f]{64}$/);
      expect(computePlanHash('{"name":"famille-1"}')).to.equal(computePlanHash('{"name":"famille-1"}'));
      expect(computePlanHash('{"name":"famille-1"}')).not.to.equal(computePlanHash('{"name":"famille-2"}'));
    });
  });

  describe('#startSimulationRun', function () {
    it('deposits plan, bank and an in-progress manifest under a new UUID', async function () {
      const { storage, now, generateId } = buildContext();

      const manifest = await startSimulationRun({
        storage,
        now,
        generateId,
        manifestFields: MANIFEST_FIELDS,
        plan: { name: 'famille-1' },
        bankEntries: [{ challengeId: 'challenge1' }],
        bankSummary: { totalChallenges: 1 },
      });

      expect(manifest).to.deep.include({
        simulationId: 'sim-1',
        status: 'en-cours',
        startedAt: '2026-12-02T10:00:00.000Z',
        versionId: 23,
      });
      expect(await storage.readJson({ key: 'simulations/sim-1/manifest.json' })).to.deep.equal(manifest);
      expect(await storage.readJson({ key: 'simulations/sim-1/plan.json' })).to.deep.equal({ name: 'famille-1' });
      expect(await storage.readJson({ key: 'simulations/sim-1/banque.json' })).to.deep.equal([
        { challengeId: 'challenge1' },
      ]);
      expect(await storage.readJson({ key: 'simulations/sim-1/banque-resume.json' })).to.deep.equal({
        totalChallenges: 1,
      });
    });
  });

  describe('#runBatches', function () {
    it('deposits every batch, then a completed manifest', async function () {
      const { storage, now, generateId } = buildContext();
      const manifest = await startSimulationRun({
        storage,
        now,
        generateId,
        manifestFields: MANIFEST_FIELDS,
        plan: {},
        bankEntries: [],
      });
      const batches = planBatches({ cells: CELLS, from: 0, to: 4, batchSize: 2 });
      const progress = [];

      const completedManifest = await runBatches({
        storage,
        now,
        manifest,
        batches,
        generateBatchRecords: generateRecords,
        onBatchDeposited: ({ depositedCount, missingCount }) => progress.push(`${depositedCount}/${missingCount}`),
      });

      expect(completedManifest.status).to.equal('terminee');
      expect(completedManifest.outputs.numberOfPassations).to.equal(8);
      expect(completedManifest.outputs.files).to.have.lengthOf(4);
      expect(progress).to.deep.equal(['1/4', '2/4', '3/4', '4/4']);
      expect(await storage.readJson({ key: 'simulations/sim-1/manifest.json' })).to.deep.equal(completedManifest);
      const firstBatchKey = buildBatchKey({ simulationId: 'sim-1', ...batches[0] });
      expect(await collect(storage.readJsonLinesGzip({ key: firstBatchKey }))).to.deep.equal([
        { cell: { capacity: -1 }, passationIndex: 0 },
        { cell: { capacity: -1 }, passationIndex: 1 },
      ]);
    });

    it('marks the run interrupted, keeps the batches already deposited, and rethrows', async function () {
      const { storage, now, generateId } = buildContext();
      const manifest = await startSimulationRun({
        storage,
        now,
        generateId,
        manifestFields: MANIFEST_FIELDS,
        plan: {},
        bankEntries: [],
      });
      const batches = planBatches({ cells: CELLS, from: 0, to: 4, batchSize: 2 });

      const run = runBatches({
        storage,
        now,
        manifest,
        batches,
        generateBatchRecords: generateRecordsFailingOn(batches[2]),
      });

      await expect(run).to.be.rejectedWith('container stopped');
      const interruptedManifest = await storage.readJson({ key: 'simulations/sim-1/manifest.json' });
      expect(interruptedManifest.status).to.equal('interrompue');
      expect(interruptedManifest.outputs.numberOfPassations).to.equal(4);
      expect(interruptedManifest.outputs.files).to.deep.equal(
        [batches[0], batches[1]].map((batch) => buildBatchKey({ simulationId: 'sim-1', ...batch })).toSorted(),
      );
    });
  });

  describe('#resumeSimulationRun', function () {
    it('resumes under the same UUID and only computes the missing batches', async function () {
      const { storage, now, generateId } = buildContext();
      const manifest = await startSimulationRun({
        storage,
        now,
        generateId,
        manifestFields: MANIFEST_FIELDS,
        plan: {},
        bankEntries: [],
      });
      const batches = planBatches({ cells: CELLS, from: 0, to: 4, batchSize: 2 });
      await runBatches({
        storage,
        now,
        manifest,
        batches,
        generateBatchRecords: generateRecordsFailingOn(batches[2]),
      }).catch((interruption) => interruption);
      const computedBatches = [];

      const resumedManifest = await resumeSimulationRun({ storage, now, simulationId: 'sim-1' });
      const completedManifest = await runBatches({
        storage,
        now,
        manifest: resumedManifest,
        batches,
        generateBatchRecords: (batch) => {
          computedBatches.push(batch);
          return generateRecords(batch);
        },
      });

      expect(resumedManifest.simulationId).to.equal('sim-1');
      expect(resumedManifest.status).to.equal('en-cours');
      expect(resumedManifest.resumedAt).to.have.lengthOf(1);
      expect(computedBatches).to.deep.equal([batches[2], batches[3]]);
      expect(completedManifest.status).to.equal('terminee');
      expect(completedManifest.outputs.numberOfPassations).to.equal(8);
      expect(completedManifest.resumedAt).to.deep.equal(resumedManifest.resumedAt);
    });

    it('refuses to resume a completed run', async function () {
      const { storage, now, generateId } = buildContext();
      const manifest = await startSimulationRun({
        storage,
        now,
        generateId,
        manifestFields: MANIFEST_FIELDS,
        plan: {},
        bankEntries: [],
      });
      await runBatches({
        storage,
        now,
        manifest,
        batches: planBatches({ cells: CELLS, from: 0, to: 4 }),
        generateBatchRecords: generateRecords,
      });

      await expect(resumeSimulationRun({ storage, now, simulationId: 'sim-1' })).to.be.rejectedWith(
        'Simulation run sim-1 is already completed: nothing to resume',
      );
    });
  });
});
