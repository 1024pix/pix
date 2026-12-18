import { expect } from 'chai';

import {
  coversRange,
  findReuseIncompatibilities,
  findReuseWarnings,
  parseBatchKey,
  parseReusedSimulationIds,
  selectReusedBatchKeys,
  splitReusedCells,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/reuse.js';

const PLAN = {
  locale: 'fr-fr',
  challengesConfiguration: { maximumAssessmentLength: 20 },
  grid: { initialCapacity: [-3], variationPercent: [0.5], capacity: [0, 1] },
};
const BANK_ENTRIES = [{ challengeId: 'c1', difficulty: 0 }];
const CURRENT = {
  versionId: 23,
  versionConfiguration: { variationPercent: 0.5 },
  plan: PLAN,
  bankEntries: BANK_ENTRIES,
};

function buildReused(overrides = {}) {
  return {
    manifest: { status: 'terminee', versionId: 23, versionConfiguration: { variationPercent: 0.5 } },
    plan: {
      ...PLAN,
      grid: { capacity: { from: -7, to: 7, step: 0.5 }, initialCapacity: [-3], variationPercent: [0.5] },
    },
    bankEntries: BANK_ENTRIES,
    ...overrides,
  };
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | reuse', function () {
  describe('#parseBatchKey', function () {
    it('reads the cell and the range of a batch file', function () {
      expect(
        parseBatchKey('simulations/sim-1/passations/capacity=-1_initialCapacity=-3_passations-0-200.jsonl.gz'),
      ).to.deep.equal({ cellKey: 'capacity=-1_initialCapacity=-3', from: 0, to: 200 });
      expect(parseBatchKey('simulations/sim-1/manifest.json')).to.be.null;
    });
  });

  describe('#parseReusedSimulationIds', function () {
    it('gives the distinct UUIDs, none without the option', function () {
      expect(parseReusedSimulationIds(' sim-1, sim-2,sim-1 ')).to.deep.equal(['sim-1', 'sim-2']);
      expect(parseReusedSimulationIds(undefined)).to.deep.equal([]);
    });
  });

  describe('#coversRange', function () {
    it('needs every passation index of the range, in one batch or several contiguous ones', function () {
      expect(coversRange([{ from: 0, to: 200 }], { from: 0, to: 200 })).to.be.true;
      expect(
        coversRange(
          [
            { from: 100, to: 200 },
            { from: 0, to: 100 },
          ],
          { from: 0, to: 200 },
        ),
      ).to.be.true;
      expect(coversRange([{ from: 0, to: 500 }], { from: 200, to: 500 })).to.be.true;
      expect(
        coversRange(
          [
            { from: 0, to: 100 },
            { from: 150, to: 200 },
          ],
          { from: 0, to: 200 },
        ),
      ).to.be.false;
      expect(coversRange([], { from: 0, to: 200 })).to.be.false;
    });
  });

  describe('#splitReusedCells', function () {
    it('reuses a cell from the first run covering its range, and simulates the others', function () {
      const cells = [{ capacity: -1 }, { capacity: 0 }, { capacity: 8 }];
      const reusedRuns = [
        {
          simulationId: 'sim-a',
          depositedKeys: ['simulations/sim-a/passations/capacity=0_passations-0-100.jsonl.gz'],
        },
        {
          simulationId: 'sim-b',
          depositedKeys: [
            'simulations/sim-b/passations/capacity=-1_passations-0-200.jsonl.gz',
            'simulations/sim-b/passations/capacity=0_passations-0-200.jsonl.gz',
          ],
        },
      ];

      expect(splitReusedCells({ cells, from: 0, to: 200, reusedRuns })).to.deep.equal({
        cellsToSimulate: [{ capacity: 8 }],
        reusedPassations: [{ simulationId: 'sim-b', cellKeys: ['capacity=-1', 'capacity=0'] }],
      });
    });

    it('simulates every cell without reused run', function () {
      const cells = [{ capacity: 0 }];

      expect(splitReusedCells({ cells, from: 0, to: 200, reusedRuns: [] })).to.deep.equal({
        cellsToSimulate: cells,
        reusedPassations: [],
      });
    });
  });

  describe('#selectReusedBatchKeys', function () {
    it('keeps the batch files of the reused cells overlapping the range', function () {
      const depositedKeys = [
        'simulations/sim-b/passations/capacity=0_passations-0-200.jsonl.gz',
        'simulations/sim-b/passations/capacity=0_passations-200-500.jsonl.gz',
        'simulations/sim-b/passations/capacity=1_passations-0-200.jsonl.gz',
      ];

      expect(selectReusedBatchKeys({ depositedKeys, cellKeys: ['capacity=0'], from: 0, to: 200 })).to.deep.equal([
        'simulations/sim-b/passations/capacity=0_passations-0-200.jsonl.gz',
      ]);
    });
  });

  describe('#findReuseIncompatibilities', function () {
    it('accepts a completed run of another grid, with the same version, configuration, language and bank', function () {
      expect(findReuseIncompatibilities({ current: CURRENT, reused: buildReused() })).to.deep.equal([]);
    });

    it('lists every reason that would make the passations different', function () {
      const reused = buildReused({
        manifest: { status: 'interrompue', versionId: 22, versionConfiguration: { variationPercent: 0 } },
        plan: {
          locale: 'en',
          accessibilityAdjustmentNeeded: true,
          challengesConfiguration: { maximumAssessmentLength: 32 },
          grid: { capacity: [0] },
        },
        bankEntries: [],
      });

      expect(findReuseIncompatibilities({ current: CURRENT, reused })).to.deep.equal([
        'run not completed (interrompue)',
        'version 22 instead of 23',
        'different version configuration',
        'different challengesConfiguration in the plan',
        'locale en instead of fr-fr',
        'different accessibilityAdjustmentNeeded',
        'different grid parameters (cell keys would not match)',
        'different bank (banque.json)',
      ]);
    });

    it('does not compare a version configuration that was not recorded (runs started before it was)', function () {
      const reused = buildReused({ manifest: { status: 'terminee', versionId: 23 } });

      expect(findReuseIncompatibilities({ current: CURRENT, reused })).to.deep.equal([]);
    });
  });

  describe('#findReuseWarnings', function () {
    it('warns about an unrecorded version configuration and another deployed commit', function () {
      const reused = { simulationId: 'sim-old', manifest: { versionId: 23, deployedCommit: 'abc' } };

      expect(findReuseWarnings({ current: { deployedCommit: 'def' }, reused })).to.deep.equal([
        'Lancement réutilisé sim-old : configuration de la version non enregistrée, seul son identifiant (23) est comparé',
        'Lancement réutilisé sim-old simulé avec le commit abc, celui-ci avec def : vérifier que le code de l’algorithme n’a pas changé',
      ]);
    });

    it('gives no warning for a run recorded with the same commit', function () {
      const reused = {
        simulationId: 'sim-old',
        manifest: { versionId: 23, versionConfiguration: {}, deployedCommit: 'abc' },
      };

      expect(findReuseWarnings({ current: { deployedCommit: 'abc' }, reused })).to.deep.equal([]);
    });
  });
});
