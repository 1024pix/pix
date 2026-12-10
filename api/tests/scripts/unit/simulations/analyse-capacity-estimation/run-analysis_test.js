import { expect } from 'chai';
import sinon from 'sinon';

import { buildAnalysisKeys } from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-run.js';
import { runAnalysis } from '../../../../../scripts/simulations/analyse-capacity-estimation/run-analysis.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { runSimulation } from '../../../../../scripts/simulations/simulate-capacity-estimation/run-simulation.js';
import { createFakeS3 } from '../helpers/fake-s3.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

const PLAN_KEY = 'plans/20261209/famille-1.json';
const PLAN = {
  name: 'famille-1',
  locale: 'fr-fr',
  challengesConfiguration: FAMILY_1_OVERRIDES,
  grid: { initialCapacity: [-3, 3], variationPercent: [0.5], capacity: [-1, 0, 2] },
};
const LOADED_VERSION = Object.freeze({ id: 23, challengesConfiguration: VERSION_CONFIGURATION });

function buildClock() {
  let tick = 0;
  return () => new Date(Date.UTC(2026, 11, 9, 10, 0, tick++)).toISOString();
}

function buildIdGenerator() {
  let runIndex = 0;
  return () => `run-${++runIndex}`;
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | run-analysis', function () {
  let storage;
  let now;
  let generateId;
  let logger;
  let publishReport;

  beforeEach(async function () {
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    storage = createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });
    await storage.uploadJson({ key: PLAN_KEY, value: PLAN });
    now = buildClock();
    generateId = buildIdGenerator();
    logger = { info: sinon.stub(), warn: sinon.stub() };
    publishReport = sinon.stub().resolves();
  });

  afterEach(function () {
    sinon.restore();
  });

  function simulateFirstRound() {
    return runSimulation({
      options: { versionId: 23, planKey: PLAN_KEY, kind: 'temps-1', from: 0, to: 4, smokeTest: false },
      storage,
      loadVersion: async () => LOADED_VERSION,
      findChallenges: async () => buildChallengeBank(),
      now,
      generateId,
      measureMilliseconds: () => 0,
      environment: { CONTAINER_VERSION: 'abc123' },
      publishReport,
      logger,
    });
  }

  function analyse(options) {
    return runAnalysis({
      options,
      storage,
      now,
      generateId,
      loadCompetenceIndexes: async () => new Map(),
      publishReport,
      logger,
    });
  }

  it('deposits the preliminary checks and the cells to complete at the intermediate stage', async function () {
    const { simulationId } = await simulateFirstRound();

    const manifest = await analyse({ stage: 'intermediaire', simulationIds: simulationId });

    const analysisKeys = buildAnalysisKeys(manifest.analysisId);
    expect(manifest).to.deep.include({ stage: 'intermediaire', status: 'terminee' });
    expect(manifest.outputs.files).to.deep.equal([analysisKeys.preliminaryChecks, analysisKeys.cellsToComplete]);
    expect(await storage.readJson({ key: analysisKeys.cellsToComplete })).to.have.property('cellKeys');
    expect(publishReport).to.have.been.calledTwice;
  });

  it('deposits the results and their page at the final stage', async function () {
    const { simulationId } = await simulateFirstRound();

    const manifest = await analyse({ stage: 'finale', simulationIds: simulationId });

    const analysisKeys = buildAnalysisKeys(manifest.analysisId);
    const results = await storage.readJson({ key: analysisKeys.results });
    expect(manifest).to.deep.include({ stage: 'finale', status: 'terminee' });
    expect(results.cells).to.have.lengthOf(6);
    expect(results.simulationIds).to.deep.equal([simulationId]);
    expect(await storage.readText({ key: analysisKeys.resultsPage })).to.contain('<html');
  });

  it('marks the analysis interrupted, keeps its error and still publishes the report when it fails', async function () {
    const { simulationId } = await simulateFirstRound();
    sinon.stub(storage, 'uploadHtml').rejects(new Error('bucket unavailable'));

    await expect(analyse({ stage: 'finale', simulationIds: simulationId })).to.be.rejectedWith('bucket unavailable');

    const analysisManifest = await storage.readJson({ key: buildAnalysisKeys('run-2').manifest });
    expect(analysisManifest.status).to.equal('interrompue');
    expect(publishReport).to.have.been.calledTwice;
  });

  it('refuses a simulation run missing from the bucket before starting the analysis', async function () {
    await expect(analyse({ stage: 'finale', simulationIds: 'sim-missing' })).to.be.rejectedWith(
      'Simulation run sim-missing not found on the bucket',
    );
    expect(await storage.listKeys({ prefix: 'analyses/' })).to.be.empty;
  });
});
