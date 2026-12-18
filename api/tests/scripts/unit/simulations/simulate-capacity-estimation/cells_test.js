import { expect } from 'chai';

import { buildCellKey, selectCells } from '../../../../../scripts/simulations/simulate-capacity-estimation/cells.js';

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | cells', function () {
  describe('#buildCellKey', function () {
    it('lists every key, sorted', function () {
      expect(buildCellKey({ initialCapacity: -3, variationPercent: 0.5, capacity: -7 })).to.equal(
        'capacity=-7_initialCapacity=-3_variationPercent=0.5',
      );
    });

    it('does not depend on the key order', function () {
      expect(buildCellKey({ capacity: 1, initialCapacity: 0 })).to.equal(
        buildCellKey({ initialCapacity: 0, capacity: 1 }),
      );
    });
  });

  describe('#selectCells', function () {
    it('keeps only the cells whose key is listed', function () {
      const cells = [{ capacity: -1 }, { capacity: 0 }, { capacity: 1 }];

      expect(selectCells(cells, ['capacity=0', 'capacity=1', 'capacity=9'])).to.deep.equal([
        { capacity: 0 },
        { capacity: 1 },
      ]);
    });
  });
});
