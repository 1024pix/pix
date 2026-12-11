import { randomUUID } from 'node:crypto';

import { expect } from 'chai';
import sinon from 'sinon';

import { buildAnalysisKeys } from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-run.js';
import {
  findRecordedEarlyStopThreshold,
  selectRetainedConfiguration,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/family-3-analysis.js';
import {
  assertStageMatchesFamily,
  runAnalysis,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/run-analysis.js';
import { EARLY_STOP_THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { runSimulation } from '../../../../../scripts/simulations/simulate-capacity-estimation/run-simulation.js';
import { createFakeS3 } from '../helpers/fake-s3.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

const FAMILY_2_PLAN_KEY = 'plans/20261210/famille-2.json';
const FAMILY_3_PLAN_KEY = 'plans/20261211/famille-3.json';
const FAMILY_2_ANALYSIS_ID = randomUUID();
// half of the skills of every competence of the test bank: every imposed position can be served
const PROFILE_SKILL_IDS = buildChallengeBank()
  .filter((challenge, challengeIndex) => Math.floor(challengeIndex / 8) % 2 === 0)
  .map(({ skill }) => skill.id);
const FAMILY_2_PLAN = {
  name: 'famille-2',
  locale: 'fr-fr',
  challengesConfiguration: { ...FAMILY_1_OVERRIDES, questionNumberToPickFromSkillList: [4, 9, 14, 19] },
  targetProfiles: [{ id: 'profil-1', skillIds: PROFILE_SKILL_IDS }],
  grid: { initialCapacity: [-3], variationPercent: [0.5], targetProfileId: ['profil-1'], capacity: [-4, 0, 2] },
};
const EARLY_STOP_GRID = {
  earlyStopConsecutiveFailures: [3],
  earlyStopMinimumLength: [4, 6],
  earlyStopConfidence: [0.8],
};
const FAMILY_3_PLAN = {
  ...FAMILY_2_PLAN,
  name: 'famille-3',
  referenceAnalysisId: FAMILY_2_ANALYSIS_ID,
  earlyStop: { grid: EARLY_STOP_GRID },
  grid: {
    ...FAMILY_2_PLAN.grid,
    capacity: { aroundEarlyStopThreshold: { easiestShare: 0.1, successRate: 0.15, indifferenceZone: 1 } },
  },
};
const LOGGER = { info: sinon.stub(), warn: sinon.stub() };

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-3-analysis', function () {
  let storage;
  let tick;

  function now() {
    return new Date(Date.UTC(2026, 11, 11, 10, 0, tick++)).toISOString();
  }

  function simulate({ planKey, kind, from, to }) {
    return runSimulation({
      options: { versionId: 23, planKey, kind, from, to, smokeTest: false },
      storage,
      loadVersion: async (id) => ({ id, challengesConfiguration: VERSION_CONFIGURATION }),
      findChallenges: async () => buildChallengeBank(),
      now,
      generateId: randomUUID,
      measureMilliseconds: () => 0,
      environment: { CONTAINER_VERSION: 'abc123' },
      publishReport: sinon.stub().resolves(),
      logger: LOGGER,
    });
  }

  function analyse({ stage, simulationIds, tuningAnalysisId }) {
    return runAnalysis({
      options: { stage, simulationIds: simulationIds.join(','), tuningAnalysisId },
      storage,
      now,
      generateId: randomUUID,
      loadCompetenceIndexes: async () => new Map(),
      publishReport: sinon.stub().resolves(),
      logger: LOGGER,
    });
  }

  async function simulateFamily2Base() {
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: FAMILY_2_PLAN });
    const baseRun = await simulate({ planKey: FAMILY_2_PLAN_KEY, kind: 'temps-1', from: 0, to: 6 });
    await storage.uploadJson({
      key: buildAnalysisKeys(FAMILY_2_ANALYSIS_ID).results,
      value: { analysisId: FAMILY_2_ANALYSIS_ID, simulationIds: [baseRun.simulationId] },
    });
    await storage.uploadJson({ key: FAMILY_3_PLAN_KEY, value: FAMILY_3_PLAN });
  }

  beforeEach(function () {
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    storage = createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });
    tick = 0;
  });

  afterEach(function () {
    sinon.restore();
  });

  it('judges every configuration on the tuning series, with the family 2 passations on the stop curves', async function () {
    await simulateFamily2Base();
    const tuningRun = await simulate({ planKey: FAMILY_3_PLAN_KEY, kind: 'reglage', from: 0, to: 10 });

    const manifest = await analyse({ stage: 'reglage', simulationIds: [tuningRun.simulationId] });

    const analysisKeys = buildAnalysisKeys(manifest.analysisId);
    const results = await storage.readJson({ key: analysisKeys.results });
    const preliminaryChecks = await storage.readJson({ key: analysisKeys.preliminaryChecks });
    const { capacities } = tuningRun.parameters.capacityFromEarlyStopThreshold;
    expect(manifest).to.deep.include({ stage: 'reglage', status: 'terminee', thresholds: EARLY_STOP_THRESHOLDS });
    expect(manifest.links.referenceAnalysisId).to.equal(FAMILY_2_ANALYSIS_ID);
    expect(preliminaryChecks).to.deep.include({ numberOfSeriesPassations: 30, numberOfBasePassations: 18 });
    expect(preliminaryChecks.earlyStopThreshold.consistent).to.be.true;
    expect(results).to.deep.include({ family: 'famille-3', stage: 'reglage' });
    expect(results.configurations).to.have.lengthOf(2);
    expect(results.configuration.grid.capacity).to.deep.equal(capacities);
    expect(results.configuration.fixed).to.have.property('maximumAssessmentLength');
    expect(results.configurations[0].statisticsBelow.n).to.equal(10);
    expect(results.configurations[0].stopCurve.map(({ capacity }) => capacity)).to.deep.equal(
      [...capacities, -4, 0, 2].toSorted((first, second) => first - second),
    );
    expect(await storage.readText({ key: analysisKeys.resultsPage })).to.contain('Famille 3');
  });

  it('checks only the retained configuration on new passations at the validation stage', async function () {
    await simulateFamily2Base();
    const tuningRun = await simulate({ planKey: FAMILY_3_PLAN_KEY, kind: 'reglage', from: 0, to: 10 });
    const validationRun = await simulate({ planKey: FAMILY_3_PLAN_KEY, kind: 'validation', from: 10, to: 20 });
    const tuningAnalysisId = randomUUID();
    await storage.uploadJson({
      key: buildAnalysisKeys(tuningAnalysisId).results,
      value: {
        analysisId: tuningAnalysisId,
        simulationIds: [tuningRun.simulationId],
        retainedConfigurationKey: 'earlyStopConfidence=0.8_earlyStopConsecutiveFailures=3_earlyStopMinimumLength=6',
      },
    });

    const manifest = await analyse({
      stage: 'validation',
      simulationIds: [validationRun.simulationId],
      tuningAnalysisId,
    });

    const analysisKeys = buildAnalysisKeys(manifest.analysisId);
    const results = await storage.readJson({ key: analysisKeys.results });
    const preliminaryChecks = await storage.readJson({ key: analysisKeys.preliminaryChecks });
    expect(manifest.links.tuningAnalysisId).to.equal(tuningAnalysisId);
    expect(results.configurations.map(({ earlyStopMinimumLength }) => earlyStopMinimumLength)).to.deep.equal([6]);
    expect(results.validationPassed).to.be.a('boolean');
    expect(preliminaryChecks.disjointSeries.disjoint).to.be.true;
    expect(preliminaryChecks.numberOfBasePassations).to.equal(0);
  });

  it('reports a validation series overlapping the tuning one', async function () {
    await simulateFamily2Base();
    const tuningRun = await simulate({ planKey: FAMILY_3_PLAN_KEY, kind: 'reglage', from: 0, to: 10 });
    const overlappingRun = await simulate({ planKey: FAMILY_3_PLAN_KEY, kind: 'validation', from: 5, to: 15 });
    const tuningAnalysisId = randomUUID();
    await storage.uploadJson({
      key: buildAnalysisKeys(tuningAnalysisId).results,
      value: {
        analysisId: tuningAnalysisId,
        simulationIds: [tuningRun.simulationId],
        retainedConfigurationKey: 'earlyStopConfidence=0.8_earlyStopConsecutiveFailures=3_earlyStopMinimumLength=4',
      },
    });

    const manifest = await analyse({
      stage: 'validation',
      simulationIds: [overlappingRun.simulationId],
      tuningAnalysisId,
    });

    const preliminaryChecks = await storage.readJson({ key: buildAnalysisKeys(manifest.analysisId).preliminaryChecks });
    expect(preliminaryChecks.disjointSeries.disjoint).to.be.false;
  });

  it('refuses a validation without configuration retained by the tuning', async function () {
    await simulateFamily2Base();
    const validationRun = await simulate({ planKey: FAMILY_3_PLAN_KEY, kind: 'validation', from: 10, to: 20 });
    const tuningAnalysisId = randomUUID();
    await storage.uploadJson({
      key: buildAnalysisKeys(tuningAnalysisId).results,
      value: { analysisId: tuningAnalysisId, simulationIds: [], retainedConfigurationKey: null },
    });

    await expect(
      analyse({ stage: 'validation', simulationIds: [validationRun.simulationId], tuningAnalysisId }),
    ).to.be.rejectedWith(`Tuning analysis ${tuningAnalysisId} retained no configuration of this plan`);
  });

  describe('#assertStageMatchesFamily', function () {
    it('accepts the tuning and validation stages for family 3 only', function () {
      expect(() => assertStageMatchesFamily({ stage: 'reglage', isFamily3: true })).not.to.throw();
      expect(() => assertStageMatchesFamily({ stage: 'finale', isFamily3: true })).to.throw(
        'A family 3 plan is analysed at the stages reglage and validation, not finale',
      );
      expect(() => assertStageMatchesFamily({ stage: 'validation', isFamily3: false })).to.throw(
        'The stage validation is for a family 3 plan (earlyStop)',
      );
    });
  });

  describe('#findRecordedEarlyStopThreshold and #selectRetainedConfiguration', function () {
    it('refuses runs not simulated around θ_seuil, or recording different θ_seuil', function () {
      expect(() => findRecordedEarlyStopThreshold([{ parameters: { capacityFromEarlyStopThreshold: null } }])).to.throw(
        'Family 3 runs must be simulated around θ_seuil',
      );
      expect(() =>
        findRecordedEarlyStopThreshold([
          { parameters: { capacityFromEarlyStopThreshold: { thetaThreshold: -2.4 } } },
          { parameters: { capacityFromEarlyStopThreshold: { thetaThreshold: -2.5 } } },
        ]),
      ).to.throw('The runs of the series record different θ_seuil');
    });

    it('keeps only the retained configuration', function () {
      const configurations = [{ configurationKey: 'k3' }, { configurationKey: 'k4' }];

      expect(
        selectRetainedConfiguration({
          configurations,
          tuningResults: { analysisId: 'ana-1', retainedConfigurationKey: 'k4' },
        }),
      ).to.deep.equal([{ configurationKey: 'k4' }]);
    });
  });
});
