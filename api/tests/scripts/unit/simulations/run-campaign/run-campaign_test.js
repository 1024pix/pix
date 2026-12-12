import { randomUUID } from 'node:crypto';

import { expect } from 'chai';
import sinon from 'sinon';

import { runAnalysis } from '../../../../../scripts/simulations/analyse-capacity-estimation/run-analysis.js';
import {
  hasStepToChain,
  runCampaign,
  runCampaignSteps,
  toCampaignFields,
  toCampaignReference,
  toEarlyStopRounds,
} from '../../../../../scripts/simulations/run-campaign/run-campaign.js';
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

  async function runChainedSteps(options) {
    const results = await runCampaignSteps({
      options,
      storage,
      now,
      generateId: buildIdGenerator('camp'),
      simulate,
      analyse,
      logger,
      print,
    });
    return results.map(({ nextStep }) => nextStep.step);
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

  describe('--chainSteps', function () {
    it('runs every step of the campaign in a row, then stops with nothing left to run', async function () {
      await createCampaign({
        storage,
        now,
        generateId: () => 'camp-1',
        campaignFields: { planKey: PLAN_KEY, versionId: 23, rounds: { firstRoundTo: 2, secondRoundTo: 4 } },
      });

      const ranSteps = await runChainedSteps({ campaignId: 'camp-1', chainSteps: true });

      expect(ranSteps).to.deep.equal([
        'essai',
        'analyse-intermediaire',
        'temps-1',
        'analyse-intermediaire',
        'temps-2',
        'analyse-finale',
      ]);
      const finalCampaign = await loadCampaign({ storage, campaignId: 'camp-1' });
      expect(finalCampaign.steps.every(({ status }) => status === 'terminee')).to.be.true;
      expect(hasStepToChain(finalCampaign.nextStep)).to.be.false;
    });

    it('runs one step without the option, and none on a dry run', async function () {
      await createCampaign({
        storage,
        now,
        generateId: () => 'camp-1',
        campaignFields: { planKey: PLAN_KEY, versionId: 23, rounds: { firstRoundTo: 2, secondRoundTo: 4 } },
      });

      expect(await runChainedSteps({ campaignId: 'camp-1', chainSteps: true, dryRun: true })).to.deep.equal(['essai']);
      expect(await storage.listKeys({ prefix: 'simulations/' })).to.be.empty;
      expect(await runChainedSteps({ campaignId: 'camp-1' })).to.deep.equal(['essai']);
    });

    it('stops the chain at the first failed step, which the campaign records', async function () {
      await createCampaign({
        storage,
        now,
        generateId: () => 'camp-1',
        campaignFields: { planKey: PLAN_KEY, versionId: 23, rounds: { firstRoundTo: 2, secondRoundTo: 4 } },
      });
      const runAnalysisForReal = analyse;
      analyse = async ({ options, campaignId }) => {
        if (options.stage === 'finale') {
          throw new Error('analyse finale en échec');
        }
        return runAnalysisForReal({ options, campaignId });
      };

      await expect(runChainedSteps({ campaignId: 'camp-1', chainSteps: true })).to.be.rejectedWith(
        'analyse finale en échec',
      );
      const campaign = await loadCampaign({ storage, campaignId: 'camp-1' });
      expect(campaign.steps.map(({ step }) => step)).to.deep.equal([
        'essai',
        'analyse-intermediaire',
        'temps-1',
        'analyse-intermediaire',
        'temps-2',
      ]);
      expect(campaign.nextStep.step).to.equal('analyse-finale');
    });
  });

  describe('#hasStepToChain', function () {
    it('goes on while a step is left to run and none is in progress', function () {
      expect(hasStepToChain({ run: { type: 'simulation' } })).to.be.true;
      expect(hasStepToChain({ run: { type: 'simulation' }, waiting: true })).to.be.false;
      expect(hasStepToChain({ run: null })).to.be.false;
    });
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

  describe('family 2', function () {
    const FAMILY_1_PLAN_KEY = 'plans/20261203/famille-1.json';
    const FAMILY_2_PLAN_KEY = 'plans/20261210/famille-2.json';
    const GRID = { initialCapacity: [-3], variationPercent: [0.5], capacity: [-1, 0, 2] };
    // half of the skills of every competence of the test bank: every imposed position can be served (H2.1 holds),
    // while the imposed challenges differ from family 1 (H2.2 can stay undecided). A profile of a few competences
    // fails H2.1 at positions 9 and 19, and such cells never go to the second round.
    const PROFILE_SKILL_IDS = buildChallengeBank()
      .filter((challenge, challengeIndex) => Math.floor(challengeIndex / 8) % 2 === 0)
      .map(({ skill }) => skill.id);

    // the plan of family 2 names its reference by UUID: runs get real UUIDs here
    function useUuidRunIds() {
      const publishReport = sinon.stub().resolves();
      simulate = ({ options, campaignId }) =>
        runSimulation({
          options,
          campaignId,
          storage,
          loadVersion: async () => LOADED_VERSION,
          findChallenges: async () => buildChallengeBank(),
          now,
          generateId: randomUUID,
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
          generateId: randomUUID,
          loadCompetenceIndexes: async () => new Map(),
          publishReport,
          logger,
        });
    }

    async function prepareReferenceAndPlan() {
      useUuidRunIds();
      await storage.uploadJson({
        key: FAMILY_1_PLAN_KEY,
        value: { name: 'famille-1', locale: 'fr-fr', challengesConfiguration: FAMILY_1_OVERRIDES, grid: GRID },
      });
      const family1Run = await simulate({
        options: { versionId: 23, planKey: FAMILY_1_PLAN_KEY, kind: 'temps-1', from: 0, to: 2, smokeTest: false },
      });
      const family1Analysis = await analyse({ options: { stage: 'finale', simulationIds: family1Run.simulationId } });
      await storage.uploadJson({
        key: FAMILY_2_PLAN_KEY,
        value: {
          name: 'famille-2',
          referenceAnalysisId: family1Analysis.analysisId,
          locale: 'fr-fr',
          challengesConfiguration: { ...FAMILY_1_OVERRIDES, questionNumberToPickFromSkillList: [4, 9, 14, 19] },
          targetProfiles: [{ id: 'profil-1', skillIds: PROFILE_SKILL_IDS }],
          grid: { ...GRID, targetProfileId: ['profil-1'] },
        },
      });
      return family1Analysis;
    }

    it('chains every step with --chainSteps, the family 1 complement included', async function () {
      const family1Analysis = await prepareReferenceAndPlan();
      await createCampaign({
        storage,
        now,
        generateId: () => 'camp-2',
        campaignFields: {
          planKey: FAMILY_2_PLAN_KEY,
          versionId: 23,
          rounds: { firstRoundTo: 2, secondRoundTo: 4 },
          reference: { analysisId: family1Analysis.analysisId, planKey: FAMILY_1_PLAN_KEY },
        },
      });

      const ranSteps = await runChainedSteps({ campaignId: 'camp-2', chainSteps: true });

      expect(ranSteps[0]).to.equal('essai');
      expect(ranSteps.at(-1)).to.equal('analyse-finale');
      expect(ranSteps).to.include('complement-appariement');
      expect(hasStepToChain((await loadCampaign({ storage, campaignId: 'camp-2' })).nextStep)).to.be.false;
    });

    it('records the family 1 reference when the campaign is created', async function () {
      const family1Analysis = await prepareReferenceAndPlan();

      const { campaign } = await runNextStep({ planKey: FAMILY_2_PLAN_KEY, versionId: 23 });

      expect(campaign.reference).to.deep.equal({ analysisId: family1Analysis.analysisId, planKey: FAMILY_1_PLAN_KEY });
    });

    it('runs every step, the family 1 complement included, then gives it to the final analysis', async function () {
      const family1Analysis = await prepareReferenceAndPlan();
      const campaign = await createCampaign({
        storage,
        now,
        generateId: () => 'camp-2',
        campaignFields: {
          planKey: FAMILY_2_PLAN_KEY,
          versionId: 23,
          rounds: { firstRoundTo: 2, secondRoundTo: 4 },
          reference: { analysisId: family1Analysis.analysisId, planKey: FAMILY_1_PLAN_KEY },
        },
      });

      const ranSteps = [];
      for (let stepIndex = 0; stepIndex < 7; stepIndex++) {
        const { nextStep } = await runNextStep({ campaignId: campaign.campaignId });
        ranSteps.push(nextStep.step);
      }

      expect(ranSteps).to.deep.equal([
        'essai',
        'analyse-intermediaire',
        'temps-1',
        'analyse-intermediaire',
        'temps-2',
        'complement-appariement',
        'analyse-finale',
      ]);
      const finalCampaign = await loadCampaign({ storage, campaignId: 'camp-2' });
      expect(finalCampaign.nextStep.step).to.be.null;
      const [, , firstRound, intermediate, secondRound, complement, finalAnalysis] = finalCampaign.steps;
      expect(finalCampaign.steps.every(({ status }) => status === 'terminee')).to.be.true;
      const complementManifest = await storage.readJson({ key: buildRunKeys(complement.runId).manifest });
      expect(complementManifest).to.deep.include({ planKey: FAMILY_1_PLAN_KEY, kind: 'complement-appariement' });
      expect(complement.parameters).to.deep.include({ from: 2, to: 4, fromAnalysisId: intermediate.runId });
      expect(finalAnalysis.parameters).to.deep.equal({
        simulationIds: [firstRound.runId, secondRound.runId],
        referenceSimulationIds: [complement.runId],
        tuningAnalysisId: null,
      });
      const preliminaryChecks = await storage.readJson({
        key: `analyses/${finalAnalysis.runId}/controles-prealables.json`,
      });
      expect(preliminaryChecks.pairing).to.deep.include({ unpairedPassations: 0, seedMismatches: 0 });
    });
  });

  describe('#toCampaignReference', function () {
    const FAMILY_2_PLAN = { referenceAnalysisId: 'ana-f1', targetProfiles: [{ id: 'profil-1', skillIds: ['skill1'] }] };

    it('gives no reference for a family 1 plan, and the plan of the reference runs for family 2', function () {
      expect(toCampaignReference({ plan: { name: 'famille-1' }, referenceResults: null })).to.be.null;
      expect(
        toCampaignReference({ plan: FAMILY_2_PLAN, referenceResults: { planKeys: ['plans/20261203/famille-1.json'] } }),
      ).to.deep.equal({ analysisId: 'ana-f1', planKey: 'plans/20261203/famille-1.json' });
    });

    it('refuses a reference read from several plans: the cells to complete would be ambiguous', function () {
      expect(() =>
        toCampaignReference({ plan: FAMILY_2_PLAN, referenceResults: { planKeys: ['plans/a.json', 'plans/b.json'] } }),
      ).to.throw('Reference analysis ana-f1: one family 1 plan expected to complete its cells, found 2');
    });
  });

  describe('family 3', function () {
    it('chains the essai, the tuning series and its analysis, then validates or ends according to the retained configuration', async function () {
      const publishReport = sinon.stub().resolves();
      simulate = ({ options, campaignId }) =>
        runSimulation({
          options,
          campaignId,
          storage,
          loadVersion: async () => LOADED_VERSION,
          findChallenges: async () => buildChallengeBank(),
          now,
          generateId: randomUUID,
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
          generateId: randomUUID,
          loadCompetenceIndexes: async () => new Map(),
          publishReport,
          logger,
        });
      const family2AnalysisId = randomUUID();
      const baseRun = await simulate({
        options: { versionId: 23, planKey: PLAN_KEY, kind: 'temps-1', from: 0, to: 4, smokeTest: false },
      });
      await storage.uploadJson({
        key: `analyses/${family2AnalysisId}/resultats.json`,
        value: { analysisId: family2AnalysisId, simulationIds: [baseRun.simulationId] },
      });
      await storage.uploadJson({
        key: 'plans/20261211/famille-3.json',
        value: {
          ...PLAN,
          name: 'famille-3',
          referenceAnalysisId: family2AnalysisId,
          earlyStop: {
            grid: { earlyStopConsecutiveFailures: [3], earlyStopMinimumLength: [4], earlyStopConfidence: [0.8] },
          },
          grid: {
            ...PLAN.grid,
            capacity: { aroundEarlyStopThreshold: { easiestShare: 0.1, successRate: 0.15, indifferenceZone: 1 } },
          },
        },
      });
      const campaign = await createCampaign({
        storage,
        now,
        generateId: () => 'camp-3',
        campaignFields: {
          planKey: 'plans/20261211/famille-3.json',
          versionId: 23,
          earlyStopRounds: { tuningTo: 10, validationTo: 20 },
        },
      });

      const ranSteps = [];
      for (let stepIndex = 0; stepIndex < 3; stepIndex++) {
        const { nextStep } = await runNextStep({ campaignId: campaign.campaignId });
        ranSteps.push(nextStep.step);
      }

      const campaignAfterTuning = await loadCampaign({ storage, campaignId: 'camp-3' });
      const tuningAnalysis = campaignAfterTuning.steps.at(-1);
      expect(ranSteps).to.deep.equal(['essai', 'reglage', 'analyse-reglage']);
      expect(tuningAnalysis).to.deep.include({ step: 'analyse-reglage', status: 'terminee' });
      expect(campaignAfterTuning.nextStep.step).to.equal(
        tuningAnalysis.outputs.summary.retainedConfigurationKeys.length > 0 ? 'validation' : null,
      );

      // --chainSteps from there: the validation and its analysis with a retained configuration, nothing otherwise
      const chainedSteps = await runChainedSteps({ campaignId: 'camp-3', chainSteps: true });
      expect(chainedSteps).to.deep.equal(
        tuningAnalysis.outputs.summary.retainedConfigurationKeys.length > 0
          ? ['validation', 'analyse-validation']
          : [null],
      );
      expect(hasStepToChain((await loadCampaign({ storage, campaignId: 'camp-3' })).nextStep)).to.be.false;
    });
  });

  describe('#toEarlyStopRounds', function () {
    it('gives the rounds of the tuning and validation series to a family 3 plan only, which has no reference', function () {
      const family3Plan = {
        referenceAnalysisId: 'ana-2',
        targetProfiles: [{ id: 'profil-1', skillIds: ['skill1'] }],
        earlyStop: { grid: {} },
      };

      expect(toEarlyStopRounds(family3Plan)).to.deep.equal({ tuningTo: 2000, validationTo: 4000 });
      expect(
        toEarlyStopRounds({ ...family3Plan, earlyStop: { grid: {}, rounds: { tuningTo: 5000, validationTo: 10000 } } }),
      ).to.deep.equal({ tuningTo: 5000, validationTo: 10000 });
      expect(toEarlyStopRounds({ name: 'famille-1' })).to.be.null;
      expect(toCampaignReference({ plan: family3Plan, referenceResults: { planKeys: [] } })).to.be.null;
    });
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
