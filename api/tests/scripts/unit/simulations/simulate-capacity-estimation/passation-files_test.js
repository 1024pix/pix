import { expect } from 'chai';

import {
  buildBatchKey,
  buildRunKeys,
  countPassations,
  findMissingBatches,
  planBatches,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-files.js';

const CELLS = [
  { initialCapacity: -3, variationPercent: 0.5, capacity: -7 },
  { initialCapacity: -3, variationPercent: 0.5, capacity: -6.5 },
];

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | passation-files', function () {
  describe('#buildRunKeys', function () {
    it('places every file of a run under its UUID', function () {
      expect(buildRunKeys('sim-1')).to.deep.equal({
        prefix: 'simulations/sim-1/',
        manifest: 'simulations/sim-1/manifest.json',
        plan: 'simulations/sim-1/plan.json',
        bank: 'simulations/sim-1/banque.json',
        bankSummary: 'simulations/sim-1/banque-resume.json',
        passationsPrefix: 'simulations/sim-1/passations/',
      });
    });
  });

  describe('#buildBatchKey', function () {
    it('names the file after the cell and the passation range', function () {
      expect(
        buildBatchKey({ simulationId: 'sim-1', cellKey: 'capacity=-7_initialCapacity=-3', from: 0, to: 200 }),
      ).to.equal('simulations/sim-1/passations/capacity=-7_initialCapacity=-3_passations-0-200.jsonl.gz');
    });
  });

  describe('#planBatches', function () {
    it('gives one batch per cell by default', function () {
      const batches = planBatches({ cells: CELLS, from: 0, to: 200 });

      expect(batches).to.deep.equal([
        { cell: CELLS[0], cellKey: 'capacity=-7_initialCapacity=-3_variationPercent=0.5', from: 0, to: 200 },
        { cell: CELLS[1], cellKey: 'capacity=-6.5_initialCapacity=-3_variationPercent=0.5', from: 0, to: 200 },
      ]);
    });

    it('cuts each cell into batches, the last one shorter', function () {
      const batches = planBatches({ cells: [CELLS[0]], from: 200, to: 500, batchSize: 120 });

      expect(batches.map(({ from, to }) => [from, to])).to.deep.equal([
        [200, 320],
        [320, 440],
        [440, 500],
      ]);
    });

    it('does not share the cells it receives', function () {
      const cells = structuredClone(CELLS);

      const [firstBatch] = planBatches({ cells, from: 0, to: 10 });
      firstBatch.cell.capacity = 99;

      expect(cells).to.deep.equal(CELLS);
    });

    it('refuses an invalid range or batch size', function () {
      expect(() => planBatches({ cells: CELLS, from: 200, to: 200 })).to.throw(/Invalid passation range/);
      expect(() => planBatches({ cells: CELLS, from: -1, to: 10 })).to.throw(/Invalid passation range/);
      expect(() => planBatches({ cells: CELLS, from: 0, to: 10, batchSize: 0 })).to.throw(/Invalid batch size/);
      expect(() => planBatches({ cells: CELLS, from: 0, to: 10, batchSize: 2.5 })).to.throw(/Invalid batch size/);
    });
  });

  describe('#findMissingBatches', function () {
    it('keeps only the batches whose file is not deposited', function () {
      const batches = planBatches({ cells: CELLS, from: 0, to: 20, batchSize: 10 });
      const depositedKeys = [
        buildBatchKey({ simulationId: 'sim-1', ...batches[0] }),
        buildBatchKey({ simulationId: 'sim-1', ...batches[3] }),
        'simulations/sim-1/manifest.json',
        buildBatchKey({ simulationId: 'other-run', ...batches[1] }),
      ];

      const missingBatches = findMissingBatches({ simulationId: 'sim-1', batches, depositedKeys });

      expect(missingBatches).to.deep.equal([batches[1], batches[2]]);
    });
  });

  describe('#countPassations', function () {
    it('adds up the passations of the batches', function () {
      expect(countPassations(planBatches({ cells: CELLS, from: 200, to: 500, batchSize: 120 }))).to.equal(600);
      expect(countPassations([])).to.equal(0);
    });
  });
});
