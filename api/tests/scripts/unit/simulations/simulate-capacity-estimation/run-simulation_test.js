import { expect } from 'chai';
import sinon from 'sinon';

import { readRunPassations } from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-run.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { buildRunKeys } from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-files.js';
import { computePlanHash } from '../../../../../scripts/simulations/simulate-capacity-estimation/run-lifecycle.js';
import { runSimulation } from '../../../../../scripts/simulations/simulate-capacity-estimation/run-simulation.js';
import { createFakeS3 } from '../helpers/fake-s3.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

const PLAN_KEY = 'plans/20261209/famille-1.json';
const PLAN = {
  name: 'famille-1',
  locale: 'fr-fr',
  challengesConfiguration: FAMILY_1_OVERRIDES,
  grid: { initialCapacity: [-3, 3], variationPercent: [0.5], capacity: [-1, 2] },
};
const LOADED_VERSION = Object.freeze({ id: 23, challengesConfiguration: VERSION_CONFIGURATION });
const LOGGER = { info: sinon.stub(), warn: sinon.stub() };

// the run that simulated a passation is recorded in it: left out to compare the passations themselves
function withoutSimulationId({ simulationId: _simulationId, ...passation }) {
  return passation;
}

async function readAnalysedPassations(storage, simulationId) {
  const manifest = await storage.readJson({ key: buildRunKeys(simulationId).manifest });
  const passations = [];
  for await (const passation of readRunPassations({ storage, simulationIds: [simulationId], manifests: [manifest] })) {
    passations.push(withoutSimulationId(passation));
  }
  return passations.toSorted((first, second) =>
    `${JSON.stringify(first.cell)}#${first.passationIndex}`.localeCompare(
      `${JSON.stringify(second.cell)}#${second.passationIndex}`,
    ),
  );
}

function buildClock() {
  let tick = 0;
  return () => new Date(Date.UTC(2026, 11, 9, 10, 0, tick++)).toISOString();
}

function buildIdGenerator() {
  let runIndex = 0;
  return () => `sim-${++runIndex}`;
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | run-simulation', function () {
  let storage;
  let dependencies;

  beforeEach(async function () {
    // guard: any random draw that is not injected makes the test fail
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    storage = createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });
    await storage.uploadJson({ key: PLAN_KEY, value: PLAN });
    dependencies = {
      storage,
      loadVersion: async () => LOADED_VERSION,
      findChallenges: async () => buildChallengeBank(),
      now: buildClock(),
      generateId: buildIdGenerator(),
      measureMilliseconds: () => 0,
      environment: { CONTAINER_VERSION: 'abc123' },
      publishReport: sinon.stub().resolves(),
      logger: LOGGER,
    };
  });

  afterEach(function () {
    sinon.restore();
  });

  function run(options) {
    return runSimulation({
      ...dependencies,
      options: { versionId: 23, planKey: PLAN_KEY, kind: 'temps-1', from: 0, to: 2, smokeTest: false, ...options },
    });
  }

  it('simulates every cell of the plan and records the run on the bucket', async function () {
    const manifest = await run({});

    expect(manifest).to.deep.include({
      simulationId: 'sim-1',
      status: 'terminee',
      planKey: PLAN_KEY,
      planHash: computePlanHash(await storage.readText({ key: PLAN_KEY })),
      deployedCommit: 'abc123',
    });
    expect(manifest.parameters).to.deep.include({ from: 0, to: 2, numberOfCells: 4 });
    expect(manifest.outputs.numberOfPassations).to.equal(8);
    expect(await storage.readJson({ key: buildRunKeys('sim-1').plan })).to.deep.equal({
      ...PLAN,
      accessibilityAdjustmentNeeded: false,
    });
    expect(await storage.readJson({ key: buildRunKeys('sim-1').bank })).to.have.lengthOf(64);
    expect(dependencies.publishReport).to.have.been.calledOnce;
  });

  it('writes the plan with its grid resolved from the bank, the hash staying the one of the written plan', async function () {
    const bankPlan = { ...PLAN, grid: { ...PLAN.grid, capacity: { fromBank: { rank: 10 }, step: 2 } } };
    await storage.uploadJson({ key: PLAN_KEY, value: bankPlan });

    const manifest = await run({});

    const recordedPlan = await storage.readJson({ key: buildRunKeys('sim-1').plan });
    expect(recordedPlan.grid.capacity).to.deep.equal({ from: -5, to: 5, step: 2 });
    expect(manifest.planHash).to.equal(computePlanHash(await storage.readText({ key: PLAN_KEY })));
    expect(manifest.parameters.capacityFromBank).to.deep.include({ from: -5, to: 5, rank: 10 });
  });

  it('simulates only the cells to complete of an intermediate analysis (second round)', async function () {
    await storage.uploadJson({
      key: 'analyses/ana-1/cellules-a-completer.json',
      value: { cellKeys: ['capacity=2_initialCapacity=3_variationPercent=0.5'] },
    });

    const manifest = await run({ kind: 'temps-2', from: 2, to: 4, fromAnalysisId: 'ana-1' });

    expect(manifest.links.fromAnalysisId).to.equal('ana-1');
    expect(manifest.parameters.numberOfCells).to.equal(1);
    expect(manifest.outputs.files).to.deep.equal([
      'simulations/sim-1/passations/capacity=2_initialCapacity=3_variationPercent=0.5_passations-2-4.jsonl.gz',
    ]);
  });

  it('resumes an interrupted run under its own UUID, with the same parameters only', async function () {
    await storage.uploadJson({
      key: 'analyses/ana-1/cellules-a-completer.json',
      value: { cellKeys: ['capacity=2_initialCapacity=3_variationPercent=0.5'] },
    });
    const firstManifest = await run({ kind: 'temps-2', from: 2, to: 4, fromAnalysisId: 'ana-1' });
    await storage.uploadJson({
      key: buildRunKeys('sim-1').manifest,
      value: { ...firstManifest, status: 'interrompue' },
    });

    const resumedManifest = await run({
      kind: 'temps-2',
      from: 2,
      to: 4,
      fromAnalysisId: 'ana-1',
      resumeSimulationId: 'sim-1',
    });

    expect(resumedManifest).to.deep.include({ simulationId: 'sim-1', status: 'terminee' });
    expect(resumedManifest.resumedAt).to.have.lengthOf(1);
    await storage.uploadJson({ key: 'analyses/ana-2/cellules-a-completer.json', value: { cellKeys: [] } });
    await expect(
      run({ kind: 'temps-2', from: 2, to: 4, fromAnalysisId: 'ana-2', resumeSimulationId: 'sim-1' }),
    ).to.be.rejectedWith(/Cannot resume run sim-1, different parameters/);
  });

  it('refuses a smoke test of another kind before reading anything', async function () {
    const loadVersion = sinon.stub().resolves(LOADED_VERSION);
    dependencies.loadVersion = loadVersion;

    await expect(run({ smokeTest: true, kind: 'temps-1' })).to.be.rejectedWith(
      'A smoke test is a run of kind essai, not temps-1',
    );
    expect(loadVersion).not.to.have.been.called;
  });

  it('marks the run interrupted and still publishes the report when a batch fails', async function () {
    dependencies.findChallenges = async () => [];

    await expect(run({})).to.be.rejected;

    const manifest = await storage.readJson({ key: buildRunKeys('sim-1').manifest });
    expect(manifest.status).to.equal('interrompue');
    expect(dependencies.publishReport).to.have.been.calledOnce;
  });

  describe('reuse of a previous run', function () {
    const WIDER_PLAN_KEY = 'plans/20261210/famille-1.json';
    const WIDER_PLAN = { ...PLAN, grid: { ...PLAN.grid, capacity: [-1, 2, 4] } };

    beforeEach(async function () {
      await storage.uploadJson({ key: WIDER_PLAN_KEY, value: WIDER_PLAN });
    });

    it('simulates only the new cells, and the analysis reads the same passations as a full run', async function () {
      await run({});

      const reusingManifest = await run({ planKey: WIDER_PLAN_KEY, reuseSimulationIds: 'sim-1' });
      const fullManifest = await run({ planKey: WIDER_PLAN_KEY });

      expect(reusingManifest.parameters.numberOfCells).to.equal(2);
      expect(reusingManifest.outputs.numberOfPassations).to.equal(4);
      expect(reusingManifest.links.reusedSimulationIds).to.deep.equal(['sim-1']);
      expect(reusingManifest.links.reusedPassations).to.deep.equal([
        {
          simulationId: 'sim-1',
          cellKeys: [
            'capacity=-1_initialCapacity=-3_variationPercent=0.5',
            'capacity=2_initialCapacity=-3_variationPercent=0.5',
            'capacity=-1_initialCapacity=3_variationPercent=0.5',
            'capacity=2_initialCapacity=3_variationPercent=0.5',
          ],
        },
      ]);
      const reusingPassations = await readAnalysedPassations(storage, reusingManifest.simulationId);
      expect(reusingPassations).to.have.lengthOf(12);
      expect(reusingPassations).to.deep.equal(await readAnalysedPassations(storage, fullManifest.simulationId));
    });

    it('refuses a previous run simulated in other conditions', async function () {
      await run({});
      await storage.uploadJson({
        key: WIDER_PLAN_KEY,
        value: { ...WIDER_PLAN, challengesConfiguration: { ...FAMILY_1_OVERRIDES, maximumAssessmentLength: 10 } },
      });

      await expect(run({ planKey: WIDER_PLAN_KEY, reuseSimulationIds: 'sim-1' })).to.be.rejectedWith(
        'Cannot reuse the passations of previous runs: sim-1: different challengesConfiguration in the plan',
      );
    });

    it('refuses to resume a run with other reused runs', async function () {
      await run({});
      const reusingManifest = await run({ planKey: WIDER_PLAN_KEY, reuseSimulationIds: 'sim-1' });
      await storage.uploadJson({
        key: buildRunKeys(reusingManifest.simulationId).manifest,
        value: { ...reusingManifest, status: 'interrompue' },
      });

      await expect(
        run({ planKey: WIDER_PLAN_KEY, resumeSimulationId: reusingManifest.simulationId }),
      ).to.be.rejectedWith(
        /different parameters \(numberOfCells: 2 in the run, 6 now; reusedSimulationIds: sim-1 in the run, {2}now\)/,
      );
    });

    it('refuses a smoke test that reuses a run', async function () {
      await expect(run({ smokeTest: true, kind: 'essai', reuseSimulationIds: 'sim-1' })).to.be.rejectedWith(
        'A smoke test cannot reuse the passations of previous runs',
      );
    });
  });
});
