import { expect } from 'chai';

import {
  findMissingReferenceCellKeys,
  findReferenceValidityRange,
  groupReferenceFeatures,
  toReferenceFeatures,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/reference-passations.js';

const CELL_KEY = 'capacity=0_initialCapacity=-3_variationPercent=0.5';
const OTHER_CELL_KEY = 'capacity=2_initialCapacity=-3_variationPercent=0.5';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | reference-passations', function () {
  describe('#toReferenceFeatures', function () {
    it('keeps the error, the seed and the final errorRate of a family 1 passation', function () {
      const features = toReferenceFeatures({
        cell: { initialCapacity: -3, variationPercent: 0.5, capacity: 0 },
        passationIndex: 7,
        seed: 42,
        answers: [
          { estimatedCapacity: 1, errorRate: 0.9 },
          { estimatedCapacity: 0.4, errorRate: 0.6 },
        ],
      });

      expect(features).to.deep.equal({
        cellKey: CELL_KEY,
        passationIndex: 7,
        seed: 42,
        error: 0.4,
        finalErrorRate: 0.6,
      });
    });
  });

  describe('#groupReferenceFeatures', function () {
    it('keeps only the needed cells, with an empty list for a cell without passation', function () {
      const grouped = groupReferenceFeatures(
        [
          { cellKey: CELL_KEY, passationIndex: 0 },
          { cellKey: 'capacity=5_initialCapacity=3_variationPercent=0', passationIndex: 0 },
        ],
        new Set([CELL_KEY, OTHER_CELL_KEY]),
      );

      expect([...grouped.entries()]).to.deep.equal([
        [CELL_KEY, [{ cellKey: CELL_KEY, passationIndex: 0 }]],
        [OTHER_CELL_KEY, []],
      ]);
      expect(findMissingReferenceCellKeys(grouped)).to.deep.equal([OTHER_CELL_KEY]);
    });

    it('refuses a reference passation read twice (overlapping runs)', function () {
      expect(() =>
        groupReferenceFeatures(
          [
            { cellKey: CELL_KEY, passationIndex: 3 },
            { cellKey: CELL_KEY, passationIndex: 3 },
          ],
          new Set([CELL_KEY]),
        ),
      ).to.throw(`Reference passations read twice: ${CELL_KEY}#3`);
    });
  });

  describe('#findReferenceValidityRange', function () {
    it('gives the validity range of family 1 for the same setting, null when it holds none or was not tested', function () {
      const referenceResults = {
        settings: [
          { setting: { initialCapacity: -3, variationPercent: 0.5 }, heldRange: [-4, 4.5] },
          { setting: { initialCapacity: 0, variationPercent: 0 }, heldRange: null },
        ],
      };

      expect(
        findReferenceValidityRange({
          referenceResults,
          setting: { initialCapacity: -3, variationPercent: 0.5, capacity: 2 },
        }),
      ).to.deep.equal([-4, 4.5]);
      expect(findReferenceValidityRange({ referenceResults, setting: { initialCapacity: 0, variationPercent: 0 } })).to
        .be.null;
      expect(findReferenceValidityRange({ referenceResults, setting: { initialCapacity: 6, variationPercent: 0 } })).to
        .be.null;
    });
  });
});
