import { expect } from 'chai';

import {
  computeBankCapacityRange,
  computeCapacitiesAroundThreshold,
  resolveCapacityGrid,
  resolveEarlyStopThresholdGrid,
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

  describe('#computeCapacitiesAroundThreshold', function () {
    it('gives θ_seuil − δ, θ_seuil and θ_seuil + δ, θ_seuil rounded to the hundredth', function () {
      expect(computeCapacitiesAroundThreshold({ thetaThreshold: -3.4567, indifferenceZone: 1 })).to.deep.equal([
        -4.46, -3.46, -2.46,
      ]);
    });
  });

  describe('#resolveEarlyStopThresholdGrid', function () {
    const CHALLENGES = Array.from({ length: 20 }, (_, index) => ({ difficulty: -5 + index * 0.5, discriminant: 1 }));

    it('replaces the grid around θ_seuil by the three capacities computed on the bank, and keeps θ_seuil', function () {
      const plan = {
        name: 'famille-3',
        grid: {
          initialCapacity: [-3],
          capacity: { aroundEarlyStopThreshold: { easiestShare: 0.1, successRate: 0.15, indifferenceZone: 1 } },
        },
      };

      const { plan: resolvedPlan, capacityFromEarlyStopThreshold } = resolveEarlyStopThresholdGrid(plan, CHALLENGES);

      const roundedThreshold = Number(capacityFromEarlyStopThreshold.thetaThreshold.toFixed(2));
      expect(resolvedPlan.grid).to.deep.equal({
        initialCapacity: [-3],
        capacity: [roundedThreshold - 1, roundedThreshold, roundedThreshold + 1].map((capacity) =>
          Number(capacity.toFixed(2)),
        ),
      });
      expect(capacityFromEarlyStopThreshold).to.deep.include({ numberOfEasiestChallenges: 2, indifferenceZone: 1 });
      expect(plan.grid.capacity).to.have.property('aroundEarlyStopThreshold');
    });

    it('keeps another grid as is', function () {
      const plan = { name: 'famille-1', grid: { capacity: [0, 1] } };

      expect(resolveEarlyStopThresholdGrid(plan, CHALLENGES)).to.deep.equal({
        plan,
        capacityFromEarlyStopThreshold: null,
      });
    });
  });
});
