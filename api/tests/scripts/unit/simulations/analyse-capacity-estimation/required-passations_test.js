import { expect } from 'chai';

import {
  combineRequiredPassations,
  estimatePassationsForMean,
  estimatePassationsForProportion,
  isDecidedOnLowerBound,
  isDecidedOnUpperBound,
  listCandidatePassations,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/required-passations.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | required-passations', function () {
  describe('#listCandidatePassations', function () {
    it('tries numbers of passations above the current one, by steps of 100, up to 50 000', function () {
      const candidates = listCandidatePassations(500);

      expect(candidates.slice(0, 2)).to.deep.equal([600, 700]);
      expect(candidates.at(-1)).to.equal(50_000);
    });
  });

  describe('#estimatePassationsForMean', function () {
    it('shrinks the half-width as 1/√n until it reaches the distance to the threshold', function () {
      expect(estimatePassationsForMean({ interval: [0.05, 0.25], threshold: 0.2, numberOfPassations: 200 })).to.equal(
        800,
      );
      expect(estimatePassationsForMean({ interval: [0.05, 0.15], threshold: 0.2, numberOfPassations: 200 })).to.be.null;
      expect(estimatePassationsForMean({ interval: [0.1, 0.3], threshold: 0.2, numberOfPassations: 200 })).to.be.null;
      // mean almost on the threshold: beyond 50 000
      expect(estimatePassationsForMean({ interval: [0.1, 0.3], threshold: 0.2001, numberOfPassations: 500 })).to.be
        .null;
    });
  });

  describe('#estimatePassationsForProportion', function () {
    it('finds the first number of passations deciding the proportion, the observed share staying the same', function () {
      const isDecided = isDecidedOnLowerBound({ threshold: 0.8, confidence: 0.95 });
      const requiredPassations = estimatePassationsForProportion({ share: 0.81, numberOfPassations: 2000, isDecided });

      expect(isDecided(Math.round(0.81 * requiredPassations), requiredPassations)).to.be.true;
      expect(isDecided(Math.round(0.81 * (requiredPassations - 100)), requiredPassations - 100)).to.be.false;
      expect(estimatePassationsForProportion({ share: 0.8, numberOfPassations: 2000, isDecided })).to.be.null;
    });

    it('decides a proportion judged on its upper bound when the bound passes, or when the interval lies above', function () {
      const isDecided = isDecidedOnUpperBound({ threshold: 0.01, confidence: 0.95 });

      expect(isDecided(12, 2000)).to.be.true;
      expect(isDecided(80, 2000)).to.be.true;
      expect(isDecided(22, 2000)).to.be.false;
    });
  });

  describe('#combineRequiredPassations', function () {
    it('takes the largest, and nothing when one hypothesis is out of reach', function () {
      expect(combineRequiredPassations([800, 1200])).to.equal(1200);
      expect(combineRequiredPassations([800, null])).to.be.null;
      expect(combineRequiredPassations([])).to.be.null;
    });
  });
});
