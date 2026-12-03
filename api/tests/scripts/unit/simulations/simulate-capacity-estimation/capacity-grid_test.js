import { expect } from 'chai';

import {
  computeBankCapacityRange,
  resolveCapacityGrid,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/capacity-grid.js';

// 12 difficulties: the 2nd lowest is -3.54, the 2nd highest 7.55
const DIFFICULTIES = [9.85, -4.38, 1, 7.55, 0, -3.54, 2, 3, -1, 4, 5, 6];

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | capacity-grid', function () {
  describe('#computeBankCapacityRange', function () {
    it('goes from the floor of the rank-th lowest difficulty to the ceil of the rank-th highest one', function () {
      expect(computeBankCapacityRange({ rank: 2, step: 0.5 }, DIFFICULTIES)).to.deep.equal({
        from: -4,
        to: 8,
        step: 0.5,
        rank: 2,
        lowDifficulty: -3.54,
        highDifficulty: 7.55,
      });
    });

    it('uses the extreme difficulties for rank 1', function () {
      expect(computeBankCapacityRange({ rank: 1, step: 0.5 }, DIFFICULTIES)).to.deep.include({ from: -5, to: 10 });
    });

    it('refuses a bank smaller than the rank', function () {
      expect(() => computeBankCapacityRange({ rank: 13, step: 0.5 }, DIFFICULTIES)).to.throw(/fewer than the rank 13/);
    });
  });

  describe('#resolveCapacityGrid', function () {
    it('replaces the bank grid by the computed range, without modifying the plan', function () {
      const plan = {
        name: 'famille-1',
        grid: { initialCapacity: [-3], capacity: { fromBank: { rank: 2 }, step: 0.5 } },
      };

      const { plan: resolvedPlan, capacityFromBank } = resolveCapacityGrid(plan, DIFFICULTIES);

      expect(resolvedPlan.grid).to.deep.equal({ initialCapacity: [-3], capacity: { from: -4, to: 8, step: 0.5 } });
      expect(capacityFromBank).to.deep.include({ from: -4, to: 8, rank: 2 });
      expect(plan.grid.capacity).to.deep.equal({ fromBank: { rank: 2 }, step: 0.5 });
    });

    it('keeps a fixed grid as is', function () {
      const plan = { name: 'famille-1', grid: { capacity: { from: -7, to: 7, step: 0.5 } } };

      expect(resolveCapacityGrid(plan, DIFFICULTIES)).to.deep.equal({ plan, capacityFromBank: null });
    });
  });
});
