import { expect } from 'chai';

import {
  computePairedCost,
  pairPassations,
  toReferenceCellKey,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/pairing.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | pairing', function () {
  describe('#toReferenceCellKey', function () {
    it('gives the key of the family 1 cell: same cell without its target profile', function () {
      const referenceCellKey = toReferenceCellKey({
        initialCapacity: -3,
        variationPercent: 0.5,
        targetProfileId: 'profil-1',
        capacity: 2,
      });

      expect(referenceCellKey).to.equal('capacity=2_initialCapacity=-3_variationPercent=0.5');
    });
  });

  describe('#pairPassations', function () {
    it('pairs by passation number, and reports passations without reference or with another seed', function () {
      const passations = [
        { passationIndex: 0, seed: 10, error: 0.3 },
        { passationIndex: 1, seed: 11, error: -0.2 },
        { passationIndex: 2, seed: 12, error: 0.1 },
      ];
      const referencePassations = [
        { passationIndex: 0, seed: 10, error: 0.1 },
        { passationIndex: 1, seed: 99, error: 0 },
        { passationIndex: 5, seed: 15, error: 0 },
      ];

      const { pairs, unpairedIndexes, seedMismatchIndexes } = pairPassations({ passations, referencePassations });

      expect(pairs).to.deep.equal([{ passation: passations[0], reference: referencePassations[0] }]);
      expect(unpairedIndexes).to.deep.equal([2]);
      expect(seedMismatchIndexes).to.deep.equal([1]);
    });
  });

  describe('#computePairedCost', function () {
    it('is positive when family 2 estimates worse, negative when better', function () {
      expect(computePairedCost({ passation: { error: -0.5 }, reference: { error: 0.2 } })).to.be.closeTo(0.3, 1e-12);
      expect(computePairedCost({ passation: { error: 0.1 }, reference: { error: -0.4 } })).to.be.closeTo(-0.3, 1e-12);
    });
  });
});
