import { expect } from 'chai';

import {
  computeClopperPearsonInterval,
  computeClopperPearsonLowerBound,
  computeMeanConfidenceInterval,
  mean,
  quantile,
  standardDeviation,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/statistics.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | statistics', function () {
  describe('#mean, #standardDeviation, #quantile', function () {
    it('computes the usual values', function () {
      expect(mean([1, 2, 3, 4])).to.equal(2.5);
      expect(standardDeviation([2, 4, 4, 4, 5, 5, 7, 9])).to.be.closeTo(2.138, 1e-3);
      expect(quantile([4, 1, 3, 2], 0.5)).to.equal(2.5);
      expect(quantile([1, 2, 3, 4, 5], 0.05)).to.be.closeTo(1.2, 1e-9);
    });

    it('returns null when there is not enough data', function () {
      expect(mean([])).to.be.null;
      expect(standardDeviation([1])).to.be.null;
      expect(quantile([], 0.5)).to.be.null;
      expect(computeMeanConfidenceInterval([1], 0.95)).to.be.null;
    });
  });

  describe('#computeMeanConfidenceInterval', function () {
    it('uses the Student quantile', function () {
      const values = Array.from({ length: 100 }, (_, index) => (index % 2 === 0 ? 1 : -1));

      const [low, high] = computeMeanConfidenceInterval(values, 0.95);

      // mean 0, sd ≈ 1.005, t(0.975, 99) = 1.9842
      expect(low).to.be.closeTo(-0.1994, 1e-4);
      expect(high).to.be.closeTo(0.1994, 1e-4);
    });
  });

  describe('#computeClopperPearsonInterval', function () {
    it('matches the reference value of the analysis plan (8 successes out of 10)', function () {
      const [low, high] = computeClopperPearsonInterval(8, 10, 0.95);

      expect(low).to.be.closeTo(0.444, 1e-3);
      expect(high).to.be.closeTo(0.975, 1e-3);
    });

    it('handles 0 and all successes', function () {
      expect(computeClopperPearsonInterval(0, 10, 0.95)[0]).to.equal(0);
      expect(computeClopperPearsonInterval(10, 10, 0.95)[1]).to.equal(1);
    });
  });

  describe('#computeClopperPearsonLowerBound', function () {
    it('gives the one-sided lower bound', function () {
      expect(computeClopperPearsonLowerBound(90, 100, 0.95)).to.be.closeTo(0.8363, 1e-4);
      expect(computeClopperPearsonLowerBound(0, 100, 0.95)).to.equal(0);
    });
  });
});
