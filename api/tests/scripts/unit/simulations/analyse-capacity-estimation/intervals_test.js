import { expect } from 'chai';

import {
  isWithin,
  overlaps,
  straddles,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/intervals.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | intervals', function () {
  describe('#isWithin', function () {
    it('accepts an interval inside the bounds, bounds included, and refuses a missing one', function () {
      expect(isWithin([-0.25, 0.25], [-0.25, 0.25])).to.be.true;
      expect(isWithin([-0.3, 0.1], [-0.25, 0.25])).to.be.false;
      expect(isWithin(null, [-0.25, 0.25])).to.be.false;
    });
  });

  describe('#overlaps', function () {
    it('fails only an interval entirely outside the bounds', function () {
      expect(overlaps([0.85, 0.9], [0.9, 0.98])).to.be.true;
      expect(overlaps([0.98, 1], [0.9, 0.98])).to.be.true;
      expect(overlaps([0.8, 0.89], [0.9, 0.98])).to.be.false;
      expect(overlaps(null, [0.9, 0.98])).to.be.false;
    });
  });

  describe('#straddles', function () {
    it('is undecided only when the value is strictly inside the interval', function () {
      expect(straddles([0.05, 0.15], 0.1)).to.be.true;
      expect(straddles([0.1, 0.15], 0.1)).to.be.false;
      expect(straddles([0.05, 0.1], 0.1)).to.be.false;
      expect(straddles(null, 0.1)).to.be.false;
    });
  });
});
