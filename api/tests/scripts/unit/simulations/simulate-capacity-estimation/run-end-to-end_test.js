import { expect } from 'chai';
import sinon from 'sinon';

import { readRunPassations } from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-run.js';
import { toPassationFeatures } from '../../../../../scripts/simulations/analyse-capacity-estimation/features.js';
import { summarizePreliminaryChecks } from '../../../../../scripts/simulations/analyse-capacity-estimation/preliminary-checks.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { createBatchRecordsGenerator } from '../../../../../scripts/simulations/simulate-capacity-estimation/batch-records.js';
import {
  buildRunKeys,
  planBatches,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-files.js';
import {
  resumeSimulationRun,
  runBatches,
  startSimulationRun,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/run-lifecycle.js';
import { createFakeS3 } from '../helpers/fake-s3.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

const CELLS = [
  { initialCapacity: -3, variationPercent: 0.5, capacity: -1 },
  { initialCapacity: 3, variationPercent: 0, capacity: 2 },
];
const LOADED_VERSION = Object.freeze({ id: 23, challengesConfiguration: VERSION_CONFIGURATION });
const MANIFEST_FIELDS = {
  kind: 'temps-1',
  planName: 'famille-1',
  planHash: 'hash-1',
  versionId: 23,
  from: 0,
  to: 3,
  numberOfCells: 2,
};

function buildClock() {
  let tick = 0;
  return () => new Date(Date.UTC(2026, 11, 2, 10, 0, tick++)).toISOString();
}

function buildRecordsGenerator(simulationId) {
  return createBatchRecordsGenerator({
    loadedVersion: LOADED_VERSION,
    planOverrides: FAMILY_1_OVERRIDES,
    challenges: buildChallengeBank(),
    locale: 'fr-fr',
    simulationId,
    planName: 'famille-1',
  });
}

function failOnBatch(generateRecordsOfBatch, failingBatchIndex, batches) {
  return async function* (batch) {
    const records = generateRecordsOfBatch(batch);
    if (batch === batches[failingBatchIndex]) {
      const { value } = await records.next();
      yield value;
      throw new Error('container stopped');
    }
    yield* records;
  };
}

async function startRun({ storage, now, simulationId }) {
  return startSimulationRun({
    storage,
    now,
    generateId: () => simulationId,
    manifestFields: MANIFEST_FIELDS,
    plan: { name: 'famille-1' },
    bankEntries: [],
  });
}

async function readPassations(storage, simulationId) {
  const keys = (await storage.listKeys({ prefix: buildRunKeys(simulationId).passationsPrefix })).toSorted();
  const passations = [];
  for (const key of keys) {
    for await (const record of storage.readJsonLinesGzip({ key })) {
      passations.push(record);
    }
  }
  return passations;
}

function withoutSimulationId(passations) {
  return passations.map(({ simulationId: _simulationId, ...passation }) => passation);
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | run end to end', function () {
  let storage;
  let now;
  let batches;

  beforeEach(function () {
    // guard: any random draw that is not injected makes the test fail
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    const fakeS3 = createFakeS3();
    storage = createSimulationStorage({ configuration: {}, dependencies: fakeS3.dependencies });
    now = buildClock();
    batches = planBatches({ cells: CELLS, from: 0, to: 3, batchSize: 2 });
  });

  afterEach(function () {
    sinon.restore();
  });

  it('deposits 20-answer passations for every cell and passation index', async function () {
    const manifest = await startRun({ storage, now, simulationId: 'sim-a' });

    const completedManifest = await runBatches({
      storage,
      now,
      manifest,
      batches,
      generateBatchRecords: buildRecordsGenerator('sim-a'),
    });

    const passations = await readPassations(storage, 'sim-a');
    expect(completedManifest.status).to.equal('terminee');
    expect(completedManifest.outputs.numberOfPassations).to.equal(6);
    expect(passations).to.have.lengthOf(6);
    expect(passations.every((passation) => passation.answers.length === 20)).to.be.true;
    expect(passations.every((passation) => passation.simulationId === 'sim-a' && passation.versionId === 23)).to.be
      .true;
  });

  it('gives the same passations for two runs with different UUIDs', async function () {
    const firstManifest = await startRun({ storage, now, simulationId: 'sim-a' });
    await runBatches({
      storage,
      now,
      manifest: firstManifest,
      batches,
      generateBatchRecords: buildRecordsGenerator('sim-a'),
    });
    const secondManifest = await startRun({ storage, now, simulationId: 'sim-b' });
    await runBatches({
      storage,
      now,
      manifest: secondManifest,
      batches,
      generateBatchRecords: buildRecordsGenerator('sim-b'),
    });

    const firstPassations = await readPassations(storage, 'sim-a');
    const secondPassations = await readPassations(storage, 'sim-b');

    expect(withoutSimulationId(secondPassations)).to.deep.equal(withoutSimulationId(firstPassations));
  });

  it('gives, after an interruption and a resumption, the same passations as an uninterrupted run', async function () {
    const referenceManifest = await startRun({ storage, now, simulationId: 'sim-a' });
    await runBatches({
      storage,
      now,
      manifest: referenceManifest,
      batches,
      generateBatchRecords: buildRecordsGenerator('sim-a'),
    });

    const interruptedManifest = await startRun({ storage, now, simulationId: 'sim-c' });
    const interruptedRun = runBatches({
      storage,
      now,
      manifest: interruptedManifest,
      batches,
      generateBatchRecords: failOnBatch(buildRecordsGenerator('sim-c'), 2, batches),
    });
    await expect(interruptedRun).to.be.rejectedWith('container stopped');
    const resumedManifest = await resumeSimulationRun({ storage, now, simulationId: 'sim-c' });
    const completedManifest = await runBatches({
      storage,
      now,
      manifest: resumedManifest,
      batches,
      generateBatchRecords: buildRecordsGenerator('sim-c'),
    });

    expect(completedManifest.status).to.equal('terminee');
    expect(completedManifest.outputs.numberOfPassations).to.equal(6);
    expect(withoutSimulationId(await readPassations(storage, 'sim-c'))).to.deep.equal(
      withoutSimulationId(await readPassations(storage, 'sim-a')),
    );
  });

  it('gives passations that the analysis reads without anomaly', async function () {
    const manifest = await startRun({ storage, now, simulationId: 'sim-a' });
    await runBatches({ storage, now, manifest, batches, generateBatchRecords: buildRecordsGenerator('sim-a') });

    const passationFeatures = [];
    for await (const passationRecord of readRunPassations({ storage, simulationIds: ['sim-a'] })) {
      passationFeatures.push(toPassationFeatures(passationRecord, { runConfiguration: FAMILY_1_OVERRIDES }));
    }
    const preliminaryChecks = summarizePreliminaryChecks(passationFeatures);

    expect(preliminaryChecks.numberOfPassations).to.equal(6);
    expect(preliminaryChecks.passationsPerCell).to.deep.equal({ numberOfCells: 2, minimum: 3, maximum: 3 });
    expect(preliminaryChecks.shortPassations.count).to.equal(0);
    expect(preliminaryChecks.competenceGap).to.deep.include({ checkedAnswers: 120, violations: 0 });
    expect(passationFeatures.every((features) => features.slope !== null && features.error !== null)).to.be.true;
  });
});
