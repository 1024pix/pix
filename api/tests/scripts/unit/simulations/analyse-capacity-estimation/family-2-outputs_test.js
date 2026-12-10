import { expect } from 'chai';

import {
  buildReferenceCellsToComplete,
  summarizePairing,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/family-2-outputs.js';
import { buildFamily2CellStatistics as buildCellStatistics } from '../helpers/family-2-fixtures.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-2-outputs', function () {
  describe('#buildReferenceCellsToComplete', function () {
    it('lists the family 1 twins of the undecided cells still below the target count', function () {
      const referenceCellsToComplete = buildReferenceCellsToComplete({
        cellStatistics: [
          buildCellStatistics({ capacity: 0, undecided: true }),
          buildCellStatistics({ capacity: 1, undecided: true }),
          buildCellStatistics({ capacity: 2 }),
        ],
        referenceCountsByCellKey: new Map([
          ['capacity=0_initialCapacity=-3_variationPercent=0.5', 200],
          ['capacity=1_initialCapacity=-3_variationPercent=0.5', 500],
        ]),
        targetCount: 500,
      });

      expect(referenceCellsToComplete).to.deep.equal({
        targetCount: 500,
        cellKeys: ['capacity=0_initialCapacity=-3_variationPercent=0.5'],
        cells: [
          { cellKey: 'capacity=0_initialCapacity=-3_variationPercent=0.5', numberOfPassations: 200 },
          { cellKey: 'capacity=1_initialCapacity=-3_variationPercent=0.5', numberOfPassations: 500 },
        ],
      });
    });
  });

  describe('#summarizePairing', function () {
    it('adds up pairs and anomalies, and names the cells with an anomaly', function () {
      const pairing = summarizePairing([
        buildCellStatistics({ capacity: 0 }),
        buildCellStatistics({ capacity: 1, unpairedIndexes: [3], seedMismatchIndexes: [2] }),
      ]);

      expect(pairing).to.deep.equal({
        numberOfPairs: 6,
        unpairedPassations: 1,
        seedMismatches: 1,
        cellKeysWithAnomaly: ['capacity=1_initialCapacity=-3_targetProfileId=<profil>_variationPercent=0.5'],
      });
    });
  });
});
