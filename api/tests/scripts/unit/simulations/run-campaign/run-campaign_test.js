import { expect } from 'chai';
import sinon from 'sinon';

import { runAnalysis } from '../../../../../scripts/simulations/analyse-capacity-estimation/run-analysis.js';
import { runCampaign, toCampaignFields } from '../../../../../scripts/simulations/run-campaign/run-campaign.js';
import { createCampaign, loadCampaign } from '../../../../../scripts/simulations/shared/campaign-store.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { buildRunKeys } from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-files.js';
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

function buildIdGenerator(prefix) {
  let index = 0;
  return () => `${prefix}-${++index}`;
}

describe('Unit | Scripts | Simulations | run-campaign', function () {
  let storage;
  let now;
  let logger;
  let simulate;
  let analyse;
  let print;

  beforeEach(async function () {
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    storage = createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });
    await storage.uploadJson({ key: PLAN_KEY, value: PLAN });
    now = buildClock();
    logger = { info: sinon.stub(), warn: sinon.stub() };
    print = sinon.stub();
    const generateRunId = buildIdGenerator('run');
    const publishReport = sinon.stub().resolves();
    simulate = ({ options, campaignId }) =>
      runSimulation({
        options,
        campaignId,
        storage,
        loadVersion: async () => LOADED_VERSION,
        findChallenges: async () => buildChallengeBank(),
        now,
        generateId: generateRunId,
        measureMilliseconds: () => 0,
        environment: { CONTAINER_VERSION: 'abc123' },
        publishReport,
        logger,
      });
    analyse = ({ options, campaignId }) =>
      runAnalysis({
        options,
        campaignId,
        storage,
        now,
        generateId: generateRunId,
        loadCompetenceIndexes: async () => new Map(),
        publishReport,
        logger,
      });
  });

  afterEach(function () {
    sinon.restore();
  });

  function runNextStep(options) {
    return runCampaign({
      options,
      storage,
      now,
      generateId: buildIdGenerator('camp'),
      simulate,
      analyse,
      logger,
      print,
    });
  }

  it('creates the campaign with its first step, the essai, and files it under its date', async function () {
    const { campaign, manifest } = await runNextStep({ planKey: PLAN_KEY, versionId: 23 });

    expect(manifest).to.deep.include({ simulationId: 'run-1', kind: 'essai', status: 'terminee' });
    expect(manifest.links.campaignId).to.equal('camp-1');
    expect(await storage.listKeys({ prefix: 'rapport/campagnes/' })).to.deep.equal([
      'rapport/campagnes/20261209/camp-1.json',
    ]);
    expect(campaign.steps.map(({ step, runId, status }) => `${step}:${runId}:${status}`)).to.deep.equal([
      'essai:run-1:terminee',
    ]);
    expect(campaign.nextStep).to.deep.include({ step: 'analyse-intermediaire', waiting: false });
    expect(print).to.have.been.calledTwice;
    expect(print.firstCall.args[0]).to.contain('║  CAMPAGNE  camp-1').and.to.contain('Étape     essai');
    expect(print.secondCall.args[0])
      .to.contain('essai run-1 : terminee')
      .and.to.contain('Suivante  analyse-intermediaire')
      .and.to.contain('--campaignId camp-1');
  });

  it('still shows the campaign and its next step when the step fails', async function () {
    simulate = async () => {
      throw new Error('bank exhausted');
    };
    await createCampaign({
      storage,
      now,
      generateId: () => 'camp-1',
      campaignFields: { planKey: PLAN_KEY, versionId: 23 },
    });

    await expect(runNextStep({ campaignId: 'camp-1' })).to.be.rejectedWith('bank exhausted');

    expect(print).to.have.been.calledTwice;
    expect(print.secondCall.args[0]).to.contain('CAMPAGNE  camp-1').and.to.contain('Suivante  essai');
  });

  it('runs every step of the campaign from its UUID alone, then has nothing left to run', async function () {
    const campaign = await createCampaign({
      storage,
      now,
      generateId: () => 'camp-1',
      campaignFields: { planKey: PLAN_KEY, versionId: 23, rounds: { firstRoundTo: 2, secondRoundTo: 4 } },
    });

    const ranSteps = [];
    for (let stepIndex = 0; stepIndex < 6; stepIndex++) {
      const { nextStep } = await runNextStep({ campaignId: campaign.campaignId });
      ranSteps.push(nextStep.step);
    }
    const { nextStep: lastStep, manifest } = await runNextStep({ campaignId: campaign.campaignId });

    expect(ranSteps).to.deep.equal([
      'essai',
      'analyse-intermediaire',
      'temps-1',
      'analyse-intermediaire',
      'temps-2',
      'analyse-finale',
    ]);
    expect(manifest).to.be.null;
    expect(lastStep).to.deep.include({ step: null, run: null });
    const finalCampaign = await loadCampaign({ storage, campaignId: 'camp-1' });
    expect(finalCampaign.steps.every(({ status }) => status === 'terminee')).to.be.true;
    const [, , firstRound, intermediate, secondRound, finalAnalysis] = finalCampaign.steps;
    expect(secondRound.parameters).to.deep.include({ from: 2, to: 4, fromAnalysisId: intermediate.runId });
    expect(finalAnalysis.parameters.simulationIds).to.deep.equal([firstRound.runId, secondRound.runId]);
    expect(await storage.readJson({ key: `analyses/${finalAnalysis.runId}/manifest.json` })).to.deep.include({
      stage: 'finale',
      status: 'terminee',
    });
  });

  it('only shows the next step on a dry run', async function () {
    await createCampaign({
      storage,
      now,
      generateId: () => 'camp-1',
      campaignFields: { planKey: PLAN_KEY, versionId: 23 },
    });

    const { nextStep, manifest } = await runNextStep({ campaignId: 'camp-1', dryRun: true });

    expect(nextStep.step).to.equal('essai');
    expect(manifest).to.be.null;
    expect(await storage.listKeys({ prefix: 'simulations/' })).to.be.empty;
  });

  it('waits for a step in progress, and resumes it under its UUID with --forceRestart', async function () {
    await runNextStep({ planKey: PLAN_KEY, versionId: 23 });
    const essaiManifest = await storage.readJson({ key: buildRunKeys('run-1').manifest });
    await storage.uploadJson({ key: buildRunKeys('run-1').manifest, value: { ...essaiManifest, status: 'en-cours' } });
    const campaignKey = 'rapport/campagnes/20261209/camp-1.json';
    const campaign = await storage.readJson({ key: campaignKey });
    await storage.uploadJson({
      key: campaignKey,
      value: { ...campaign, steps: [{ ...campaign.steps[0], status: 'en-cours' }] },
    });

    await expect(runNextStep({ campaignId: 'camp-1' })).to.be.rejectedWith(
      'Campaign camp-1: step essai still in progress; add --forceRestart if its container stopped',
    );
    const { manifest } = await runNextStep({ campaignId: 'camp-1', forceRestart: true });

    expect(manifest).to.deep.include({ simulationId: 'run-1', status: 'terminee' });
    expect(manifest.resumedAt).to.have.lengthOf(1);
  });

  it('refuses creation options with --campaignId, and a new campaign without plan or version', async function () {
    await expect(runNextStep({ campaignId: 'camp-1', planKey: PLAN_KEY })).to.be.rejectedWith(
      '--planKey: recorded when the campaign was created, not accepted with --campaignId',
    );
    await expect(runNextStep({ versionId: 23 })).to.be.rejectedWith('New campaign: --planKey required');
    await expect(runNextStep({ dryRun: true, planKey: PLAN_KEY, versionId: 23 })).to.be.rejectedWith(
      '--dryRun needs --campaignId',
    );
  });

  describe('#toCampaignFields', function () {
    it('keeps the reused runs of each round', function () {
      expect(
        toCampaignFields({
          planKey: PLAN_KEY,
          versionId: 23,
          batchSize: 100,
          reuseFirstRoundIds: 'old-1, old-2',
          reuseSecondRoundIds: 'old-3',
        }),
      ).to.deep.equal({
        planKey: PLAN_KEY,
        versionId: 23,
        batchSize: 100,
        reusedSimulationIds: { firstRound: ['old-1', 'old-2'], secondRound: ['old-3'] },
      });
    });
  });
});
