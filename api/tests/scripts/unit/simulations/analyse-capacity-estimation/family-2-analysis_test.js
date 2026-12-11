import { randomUUID } from 'node:crypto';

import { expect } from 'chai';
import sinon from 'sinon';

import { buildAnalysisKeys } from '../../../../../scripts/simulations/analyse-capacity-estimation/analysis-run.js';
import { assertReferenceOnSameVersion } from '../../../../../scripts/simulations/analyse-capacity-estimation/family-2-analysis.js';
import { runAnalysis } from '../../../../../scripts/simulations/analyse-capacity-estimation/run-analysis.js';
import { createSimulationStorage } from '../../../../../scripts/simulations/shared/storage.js';
import { isFamily2Plan } from '../../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import { runSimulation } from '../../../../../scripts/simulations/simulate-capacity-estimation/run-simulation.js';
import { createFakeS3 } from '../helpers/fake-s3.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

const FAMILY_1_PLAN_KEY = 'plans/20261203/famille-1.json';
const FAMILY_2_PLAN_KEY = 'plans/20261210/famille-2.json';
const GRID = { initialCapacity: [-3], variationPercent: [0.5], capacity: [-1, 2] };
// half of the skills of every competence of the test bank: every imposed position can be served (H2.1 holds),
// while the imposed challenges differ from family 1 (H2.2 can stay undecided). A profile of a few competences
// fails H2.1 at positions 9 and 19, and such cells never go to the second round.
const PROFILE_SKILL_IDS = buildChallengeBank()
  .filter((challenge, challengeIndex) => Math.floor(challengeIndex / 8) % 2 === 0)
  .map(({ skill }) => skill.id);
const LOGGER = { info: sinon.stub(), warn: sinon.stub() };

function buildFamily2Plan(referenceAnalysisId) {
  return {
    name: 'famille-2',
    referenceAnalysisId,
    locale: 'fr-fr',
    challengesConfiguration: { ...FAMILY_1_OVERRIDES, questionNumberToPickFromSkillList: [4, 9, 14, 19] },
    targetProfiles: [{ id: 'profil-1', skillIds: PROFILE_SKILL_IDS }],
    grid: { ...GRID, targetProfileId: ['profil-1'] },
  };
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-2-analysis', function () {
  let storage;
  let tick;

  function now() {
    return new Date(Date.UTC(2026, 11, 10, 10, 0, tick++)).toISOString();
  }

  function simulate({ planKey, from = 0, to = 4, versionId = 23 }) {
    return runSimulation({
      options: { versionId, planKey, kind: 'temps-1', from, to, smokeTest: false },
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

  function analyse({ stage, simulationIds, referenceSimulationIds }) {
    return runAnalysis({
      options: { stage, simulationIds: simulationIds.join(','), referenceSimulationIds },
      storage,
      now,
      generateId: randomUUID,
      loadCompetenceIndexes: async () => new Map(),
      publishReport: sinon.stub().resolves(),
      logger: LOGGER,
    });
  }

  async function simulateFamily1Reference() {
    await storage.uploadJson({
      key: FAMILY_1_PLAN_KEY,
      value: { name: 'famille-1', locale: 'fr-fr', challengesConfiguration: FAMILY_1_OVERRIDES, grid: GRID },
    });
    const family1Run = await simulate({ planKey: FAMILY_1_PLAN_KEY });
    const family1Analysis = await analyse({ stage: 'finale', simulationIds: [family1Run.simulationId] });
    return { family1Run, family1Analysis };
  }

  beforeEach(function () {
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    storage = createSimulationStorage({ configuration: {}, dependencies: createFakeS3().dependencies });
    tick = 0;
  });

  afterEach(function () {
    sinon.restore();
  });

  it('analyses family 2 against its family 1 reference: every passation paired, results and page', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: buildFamily2Plan(family1Analysis.analysisId) });
    const family2Run = await simulate({ planKey: FAMILY_2_PLAN_KEY });

    const analysisManifest = await analyse({ stage: 'finale', simulationIds: [family2Run.simulationId] });

    const analysisKeys = buildAnalysisKeys(analysisManifest.analysisId);
    const results = await storage.readJson({ key: analysisKeys.results });
    const preliminaryChecks = await storage.readJson({ key: analysisKeys.preliminaryChecks });
    expect(analysisManifest.links.referenceAnalysisId).to.equal(family1Analysis.analysisId);
    expect(preliminaryChecks.pairing).to.deep.equal({
      numberOfPairs: 8,
      unpairedPassations: 0,
      seedMismatches: 0,
      cellKeysWithAnomaly: [],
    });
    expect(results).to.deep.include({ family: 'famille-2', positions: [4, 9, 14, 19] });
    expect(results.cells).to.have.lengthOf(2);
    expect(results.cells[0].servedByPosition.map(({ reached }) => reached)).to.deep.equal([4, 4, 4, 4]);
    expect(results.profiles).to.have.lengthOf(1);
    expect(results.profiles[0]).to.deep.include({
      targetProfileId: 'profil-1',
      setting: { initialCapacity: -3, variationPercent: 0.5 },
      numberOfSkills: 32,
    });
    const family1Results = await storage.readJson({ key: buildAnalysisKeys(family1Analysis.analysisId).results });
    expect(results.profiles[0].referenceRange).to.deep.equal(family1Results.settings[0].heldRange);
    expect(await storage.readText({ key: analysisKeys.resultsPage })).to.contain('Famille 2');
  });

  it('lists, at the intermediate stage, the family 1 twins to complete for the pairing', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: buildFamily2Plan(family1Analysis.analysisId) });
    const family2Run = await simulate({ planKey: FAMILY_2_PLAN_KEY });

    const analysisManifest = await analyse({ stage: 'intermediaire', simulationIds: [family2Run.simulationId] });

    const referenceCellsToComplete = await storage.readJson({
      key: buildAnalysisKeys(analysisManifest.analysisId).referenceCellsToComplete,
    });
    const cellsToComplete = await storage.readJson({
      key: buildAnalysisKeys(analysisManifest.analysisId).cellsToComplete,
    });
    expect(referenceCellsToComplete.targetCount).to.equal(500);
    // with 4 passations, the interval of the cost is wide: the undecided family 2 cells have their family 1 twin to complete
    expect(cellsToComplete.cellKeys).not.to.be.empty;
    expect(referenceCellsToComplete.cellKeys).to.have.lengthOf(cellsToComplete.cellKeys.length);
    referenceCellsToComplete.cells.forEach((cell) => expect(cell.numberOfPassations).to.equal(4));
  });

  it('reads the family 1 complements given in referenceSimulationIds', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: buildFamily2Plan(family1Analysis.analysisId) });
    const family2Runs = [
      await simulate({ planKey: FAMILY_2_PLAN_KEY }),
      await simulate({ planKey: FAMILY_2_PLAN_KEY, from: 4, to: 6 }),
    ];
    const family1Complement = await simulate({ planKey: FAMILY_1_PLAN_KEY, from: 4, to: 6 });

    const analysisManifest = await analyse({
      stage: 'finale',
      simulationIds: family2Runs.map(({ simulationId }) => simulationId),
      referenceSimulationIds: family1Complement.simulationId,
    });

    const preliminaryChecks = await storage.readJson({
      key: buildAnalysisKeys(analysisManifest.analysisId).preliminaryChecks,
    });
    expect(analysisManifest.links.referenceSimulationIds).to.deep.equal([family1Complement.simulationId]);
    expect(preliminaryChecks.pairing).to.deep.include({ numberOfPairs: 12, unpairedPassations: 0 });
  });

  it('reports family 2 passations without family 1 twin', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: buildFamily2Plan(family1Analysis.analysisId) });
    const family2Run = await simulate({ planKey: FAMILY_2_PLAN_KEY, to: 6 });

    const analysisManifest = await analyse({ stage: 'finale', simulationIds: [family2Run.simulationId] });

    const preliminaryChecks = await storage.readJson({
      key: buildAnalysisKeys(analysisManifest.analysisId).preliminaryChecks,
    });
    expect(preliminaryChecks.pairing).to.deep.include({ numberOfPairs: 8, unpairedPassations: 4 });
  });

  it('refuses a family 2 cell without twin in the reference', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    const planWithAnotherCapacity = buildFamily2Plan(family1Analysis.analysisId);
    await storage.uploadJson({
      key: FAMILY_2_PLAN_KEY,
      value: { ...planWithAnotherCapacity, grid: { ...planWithAnotherCapacity.grid, capacity: [-1, 3] } },
    });
    const family2Run = await simulate({ planKey: FAMILY_2_PLAN_KEY });

    await expect(analyse({ stage: 'finale', simulationIds: [family2Run.simulationId] })).to.be.rejectedWith(
      `Family 1 cells missing from the reference ${family1Analysis.analysisId}: capacity=3_initialCapacity=-3_variationPercent=0.5`,
    );
  });

  it('lists the family 1 twins below the target count given to the analysis', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: buildFamily2Plan(family1Analysis.analysisId) });
    const family2Run = await simulate({ planKey: FAMILY_2_PLAN_KEY });

    const analysisManifest = await runAnalysis({
      options: { stage: 'intermediaire', simulationIds: family2Run.simulationId, referenceTargetCount: 4 },
      storage,
      now,
      generateId: randomUUID,
      loadCompetenceIndexes: async () => new Map(),
      publishReport: sinon.stub().resolves(),
      logger: LOGGER,
    });

    const referenceCellsToComplete = await storage.readJson({
      key: buildAnalysisKeys(analysisManifest.analysisId).referenceCellsToComplete,
    });
    expect(referenceCellsToComplete.targetCount).to.equal(4);
    expect(referenceCellsToComplete.cellKeys).to.be.empty;
  });

  it('refuses a reference simulated on another version', async function () {
    const { family1Analysis } = await simulateFamily1Reference();
    await storage.uploadJson({ key: FAMILY_2_PLAN_KEY, value: buildFamily2Plan(family1Analysis.analysisId) });
    const family2Run = await simulate({ planKey: FAMILY_2_PLAN_KEY, versionId: 18 });

    await expect(analyse({ stage: 'finale', simulationIds: [family2Run.simulationId] })).to.be.rejectedWith(
      'Reference runs simulated on version 23, family 2 on version 18',
    );
  });

  describe('#isFamily2Plan', function () {
    it('recognizes a family 2 plan by its target profiles', function () {
      expect(isFamily2Plan(buildFamily2Plan('ana-1'))).to.be.true;
      expect(isFamily2Plan({ name: 'famille-1', grid: GRID })).to.be.false;
    });
  });

  describe('#assertReferenceOnSameVersion', function () {
    it('accepts reference runs of the same version', function () {
      const referenceManifests = [
        {
          status: 'terminee',
          planName: 'famille-1',
          planHash: 'hash',
          planKey: 'plans/a.json',
          versionId: 23,
          links: {},
        },
      ];

      expect(() => assertReferenceOnSameVersion({ versionId: 23 }, referenceManifests)).not.to.throw();
    });
  });
});
