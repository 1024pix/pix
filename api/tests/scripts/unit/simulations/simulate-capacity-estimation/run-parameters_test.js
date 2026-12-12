import { expect } from 'chai';

import { buildCellKey } from '../../../../../scripts/simulations/simulate-capacity-estimation/cells.js';
import { expandGrid } from '../../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import {
  assertKindMatchesSmokeTest,
  assertResumable,
  describeProgress,
  parseCellsToComplete,
  readDeployedCommit,
  resolvePassationRange,
  resolveRunCells,
  selectSmokeTestCells,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/run-parameters.js';

const FAMILY_1_CELLS = expandGrid({
  initialCapacity: [-6, -3, 0, 3, 6],
  variationPercent: [0.5, 0],
  capacity: { from: -7, to: 7, step: 0.5 },
});

const MANIFEST = {
  simulationId: 'sim-1',
  planHash: 'hash-1',
  versionId: 23,
  kind: 'temps-1',
  parameters: { from: 0, to: 200, numberOfCells: 290, batchSize: 100 },
  links: { fromAnalysisId: null },
};
const SAME_PARAMETERS = {
  planHash: 'hash-1',
  versionId: 23,
  kind: 'temps-1',
  from: 0,
  to: 200,
  numberOfCells: 290,
  batchSize: 100,
  fromAnalysisId: null,
};

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | run-parameters', function () {
  describe('#selectSmokeTestCells', function () {
    it('takes the 3 cells of step E1 on the first target profile only (family 2)', function () {
      const family2Cells = expandGrid({
        initialCapacity: [-3],
        variationPercent: [0.5],
        targetProfileId: ['profil-1', 'profil-2'],
        capacity: [-4, 0, 8],
      });

      expect(selectSmokeTestCells(family2Cells).map(({ targetProfileId, capacity }) => `${targetProfileId}:${capacity}`)).to.deep.equal([
        'profil-1:-4',
        'profil-1:0',
        'profil-1:8',
      ]);
    });

    it('takes the 3 cells of step E1 from the family 1 grid', function () {
      expect(selectSmokeTestCells(FAMILY_1_CELLS)).to.deep.equal([
        { initialCapacity: -3, variationPercent: 0.5, capacity: -7 },
        { initialCapacity: -3, variationPercent: 0.5, capacity: 0 },
        { initialCapacity: -3, variationPercent: 0.5, capacity: 7 },
      ]);
    });

    it('follows the bounds of a grid taken from the bank', function () {
      const cells = expandGrid({
        initialCapacity: [-3],
        variationPercent: [0.5],
        capacity: { from: -4, to: 8, step: 0.5 },
      });

      expect(selectSmokeTestCells(cells).map((cell) => cell.capacity)).to.deep.equal([-4, 0, 8]);
    });

    it('takes the capacity closest to 0 when the grid does not contain 0', function () {
      const cells = expandGrid({
        initialCapacity: [-3],
        variationPercent: [0.5],
        capacity: { from: 1, to: 9, step: 0.5 },
      });

      expect(selectSmokeTestCells(cells).map((cell) => cell.capacity)).to.deep.equal([1, 1.5, 9]);
    });

    it('fails when the plan lacks these cells', function () {
      const cells = expandGrid({ initialCapacity: [0], variationPercent: [0.5], capacity: [-7, 0, 7] });

      expect(() => selectSmokeTestCells(cells)).to.throw(/Smoke test needs the cells .*: 0 found/);
    });
  });

  describe('#parseCellsToComplete', function () {
    it('reads the cell keys', function () {
      expect(parseCellsToComplete({ cellKeys: ['capacity=0_initialCapacity=-3'] })).to.deep.equal([
        'capacity=0_initialCapacity=-3',
      ]);
    });

    it('refuses another format', function () {
      expect(() => parseCellsToComplete([])).to.throw('Invalid cells to complete');
      expect(() => parseCellsToComplete({ cellKeys: [1] })).to.throw('Invalid cells to complete');
    });
  });

  describe('#resolveRunCells', function () {
    it('keeps every cell by default', function () {
      expect(resolveRunCells({ cells: FAMILY_1_CELLS, smokeTest: false })).to.have.lengthOf(290);
    });

    it('keeps the smoke test cells', function () {
      expect(resolveRunCells({ cells: FAMILY_1_CELLS, smokeTest: true })).to.have.lengthOf(3);
    });

    it('keeps the cells to complete, in plan order', function () {
      const cellKeysToComplete = [buildCellKey(FAMILY_1_CELLS[5]), buildCellKey(FAMILY_1_CELLS[1])];

      expect(resolveRunCells({ cells: FAMILY_1_CELLS, smokeTest: false, cellKeysToComplete })).to.deep.equal([
        FAMILY_1_CELLS[1],
        FAMILY_1_CELLS[5],
      ]);
    });

    it('refuses cells to complete that are not in the plan', function () {
      expect(() =>
        resolveRunCells({ cells: FAMILY_1_CELLS, smokeTest: false, cellKeysToComplete: ['capacity=99'] }),
      ).to.throw('Cells to complete not in the plan: capacity=99');
    });

    it('refuses a smoke test that completes an analysis', function () {
      expect(() =>
        resolveRunCells({ cells: FAMILY_1_CELLS, smokeTest: true, cellKeysToComplete: ['capacity=0'] }),
      ).to.throw('A smoke test cannot complete the cells of an analysis');
    });
  });

  describe('#resolvePassationRange', function () {
    it('keeps the given range', function () {
      expect(resolvePassationRange({ smokeTest: false, from: 200, to: 500 })).to.deep.equal({ from: 200, to: 500 });
    });

    it('runs passations 0 to 10 for the smoke test', function () {
      expect(resolvePassationRange({ smokeTest: true, from: 200, to: 500 })).to.deep.equal({ from: 0, to: 10 });
    });
  });

  describe('#assertKindMatchesSmokeTest', function () {
    it('accepts a smoke test of kind essai, and another run of another kind', function () {
      expect(() => assertKindMatchesSmokeTest({ smokeTest: true, kind: 'essai' })).not.to.throw();
      expect(() => assertKindMatchesSmokeTest({ smokeTest: false, kind: 'temps-1' })).not.to.throw();
    });

    it('refuses a smoke test labelled with another kind', function () {
      expect(() => assertKindMatchesSmokeTest({ smokeTest: true, kind: 'temps-1' })).to.throw(
        'A smoke test is a run of kind essai, not temps-1',
      );
    });

    it('refuses a full run labelled essai', function () {
      expect(() => assertKindMatchesSmokeTest({ smokeTest: false, kind: 'essai' })).to.throw(
        'A run of kind essai is the smoke test: add --smokeTest',
      );
    });
  });

  describe('#readDeployedCommit', function () {
    it('reads the commit given by the container, or null', function () {
      expect(readDeployedCommit({ CONTAINER_VERSION: 'abc123' })).to.equal('abc123');
      expect(readDeployedCommit({})).to.be.null;
    });
  });

  describe('#assertResumable', function () {
    it('accepts the same parameters', function () {
      expect(() => assertResumable(MANIFEST, SAME_PARAMETERS)).not.to.throw();
    });

    it('lists every different parameter', function () {
      expect(() => assertResumable(MANIFEST, { ...SAME_PARAMETERS, planHash: 'hash-2', to: 500 })).to.throw(
        'Cannot resume run sim-1, different parameters (planHash: hash-1 in the run, hash-2 now; to: 200 in the run, 500 now)',
      );
    });

    it('refuses another batch size, whose batches would not match the ones already deposited', function () {
      expect(() => assertResumable(MANIFEST, { ...SAME_PARAMETERS, batchSize: null })).to.throw(
        'Cannot resume run sim-1, different parameters (batchSize: 100 in the run, null now)',
      );
    });

    it('refuses another analysis giving the cells to complete', function () {
      const secondRoundManifest = { ...MANIFEST, kind: 'temps-2', links: { fromAnalysisId: 'ana-A' } };

      expect(() =>
        assertResumable(secondRoundManifest, { ...SAME_PARAMETERS, kind: 'temps-2', fromAnalysisId: 'ana-B' }),
      ).to.throw('Cannot resume run sim-1, different parameters (fromAnalysisId: ana-A in the run, ana-B now)');
    });

    it('does not compare the batch size of a run started before it was recorded', function () {
      const olderManifest = { ...MANIFEST, parameters: { from: 0, to: 200, numberOfCells: 290 } };

      expect(() => assertResumable(olderManifest, { ...SAME_PARAMETERS, batchSize: 50 })).not.to.throw();
    });
  });

  describe('#describeProgress', function () {
    it('gives the percentage, the average batch duration and the remaining time', function () {
      expect(describeProgress({ depositedCount: 29, missingCount: 290, elapsedMilliseconds: 58_000 })).to.deep.equal({
        depositedCount: 29,
        missingCount: 290,
        percent: 10,
        averageBatchSeconds: 2,
        remainingSeconds: 522,
      });
    });
  });
});
