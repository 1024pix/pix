import { expect } from 'chai';

import {
  computeDepartureEffects,
  findDepartureAlerts,
  findPairedPassationIndexes,
  roundDepartureEffect,
  toDepartureGroupKey,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/departure-effect.js';
import { THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

function buildFeatures({ initialCapacity, capacity = 0, variationPercent = 0.5, passationIndex, error }) {
  return { cell: { initialCapacity, variationPercent, capacity }, passationIndex, error };
}

function buildStartFeatures({ initialCapacity, errors, capacity, variationPercent, firstIndex = 0 }) {
  return errors.map((error, index) =>
    buildFeatures({ initialCapacity, capacity, variationPercent, passationIndex: firstIndex + index, error }),
  );
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | departure-effect', function () {
  describe('#toDepartureGroupKey', function () {
    it('keeps every cell parameter except the starting capacity', function () {
      expect(toDepartureGroupKey({ initialCapacity: -3, variationPercent: 0.5, capacity: 1 })).to.equal(
        'capacity=1_variationPercent=0.5',
      );
    });
  });

  describe('#findPairedPassationIndexes', function () {
    it('keeps the passation indexes simulated at every start', function () {
      const errorsByStart = [
        new Map([
          [0, 0.1],
          [1, 0.2],
          [2, 0.3],
        ]),
        new Map([
          [2, 0.1],
          [0, 0.4],
        ]),
      ];

      expect(findPairedPassationIndexes(errorsByStart)).to.deep.equal([0, 2]);
    });
  });

  describe('#computeDepartureEffects', function () {
    it('compares the starts on the same candidates: spread and interval of the paired differences', function () {
      const passationFeatures = [
        ...buildStartFeatures({ initialCapacity: -3, errors: [0.1, 0.3, 0.2, 0.4] }),
        ...buildStartFeatures({ initialCapacity: 0, errors: [0, 0.1, 0.1, 0.2] }),
        ...buildStartFeatures({ initialCapacity: 3, errors: [0.2, 0.2, 0.2, 0.2] }),
      ];

      const [effect] = computeDepartureEffects(passationFeatures, THRESHOLDS);

      // differences between the extreme starts (−3: mean 0.25; 0: mean 0.1): 0.1, 0.2, 0.1, 0.2
      // mean 0.15, sd √(0.01 / 3), t(0.975, 3) = 3.182446
      const halfWidth = (3.182446 * Math.sqrt(0.01 / 3)) / 2;
      expect(effect).to.deep.include({
        groupKey: 'capacity=0_variationPercent=0.5',
        cell: { variationPercent: 0.5, capacity: 0 },
        numberOfPairs: 4,
        highestStart: -3,
        lowestStart: 0,
        withinThreshold: true,
      });
      expect(effect.meanErrors.map(({ initialCapacity }) => initialCapacity)).to.deep.equal([-3, 0, 3]);
      expect(effect.meanErrors[0].meanError).to.be.closeTo(0.25, 1e-9);
      expect(effect.spread).to.be.closeTo(0.15, 1e-9);
      expect(effect.spreadInterval[0]).to.be.closeTo(0.15 - halfWidth, 1e-4);
      expect(effect.spreadInterval[1]).to.be.closeTo(0.15 + halfWidth, 1e-4);
    });

    it('uses only the passations simulated at every start (second round: cells completed separately)', function () {
      const passationFeatures = [
        ...buildStartFeatures({ initialCapacity: -3, errors: [0.1, 0.1, 5, 5] }),
        ...buildStartFeatures({ initialCapacity: 3, errors: [0.2, 0.2] }),
      ];

      const [effect] = computeDepartureEffects(passationFeatures, THRESHOLDS);

      expect(effect.numberOfPairs).to.equal(2);
      expect(effect.spread).to.be.closeTo(0.1, 1e-9);
    });

    it('decides H1.4 on the exact spread: above 0.25 is signalled', function () {
      const passationFeatures = [
        ...buildStartFeatures({ initialCapacity: -3, errors: [0.3, 0.3] }),
        ...buildStartFeatures({ initialCapacity: 3, errors: [0, 0] }),
        ...buildStartFeatures({ initialCapacity: -3, capacity: 1, errors: [0.25, 0.25] }),
        ...buildStartFeatures({ initialCapacity: 3, capacity: 1, errors: [0, 0] }),
      ];

      const effects = computeDepartureEffects(passationFeatures, THRESHOLDS);

      expect(effects.map(({ withinThreshold }) => withinThreshold)).to.deep.equal([false, true]);
    });

    it('gives no spread with a single start', function () {
      const [effect] = computeDepartureEffects(
        buildStartFeatures({ initialCapacity: -3, errors: [0.1, 0.2] }),
        THRESHOLDS,
      );

      expect(effect).to.deep.equal({
        groupKey: 'capacity=0_variationPercent=0.5',
        cell: { variationPercent: 0.5, capacity: 0 },
        numberOfPairs: 2,
      });
    });

    it('keeps one group per θ and variationPercent', function () {
      const passationFeatures = [
        ...buildStartFeatures({ initialCapacity: -3, errors: [0.1] }),
        ...buildStartFeatures({ initialCapacity: -3, variationPercent: 0, errors: [0.1] }),
        ...buildStartFeatures({ initialCapacity: -3, capacity: 1, errors: [0.1] }),
      ];

      expect(computeDepartureEffects(passationFeatures, THRESHOLDS).map(({ groupKey }) => groupKey)).to.deep.equal([
        'capacity=0_variationPercent=0.5',
        'capacity=0_variationPercent=0',
        'capacity=1_variationPercent=0.5',
      ]);
    });
  });

  describe('#roundDepartureEffect', function () {
    it('rounds the values for the output file', function () {
      const effect = {
        groupKey: 'capacity=0_variationPercent=0.5',
        cell: { variationPercent: 0.5, capacity: 0 },
        numberOfPairs: 2,
        meanErrors: [{ initialCapacity: -3, meanError: 0.123456 }],
        highestStart: -3,
        lowestStart: 3,
        spread: 0.111111,
        spreadInterval: [0.0123456, 0.2345678],
        withinThreshold: true,
      };

      expect(roundDepartureEffect(effect)).to.deep.include({
        meanErrors: [{ initialCapacity: -3, meanError: 0.1235 }],
        spread: 0.1111,
        spreadInterval: [0.0123, 0.2346],
      });
    });

    it('writes null values for a group without spread', function () {
      expect(roundDepartureEffect({ groupKey: 'capacity=0', cell: { capacity: 0 }, numberOfPairs: 0 })).to.deep.equal({
        groupKey: 'capacity=0',
        cell: { capacity: 0 },
        numberOfPairs: 0,
        spread: null,
        spreadInterval: null,
        withinThreshold: null,
      });
    });
  });

  describe('#findDepartureAlerts', function () {
    const departureEffects = [
      { cell: { variationPercent: 0.5, capacity: -1 }, withinThreshold: false },
      { cell: { variationPercent: 0.5, capacity: 0 }, withinThreshold: true },
      { cell: { variationPercent: 0.5, capacity: 2 }, withinThreshold: false },
      { cell: { variationPercent: 0.5, capacity: 3 }, withinThreshold: false },
      { cell: { variationPercent: 0, capacity: 1 }, withinThreshold: false },
      { cell: { variationPercent: 0.5, capacity: 1 }, withinThreshold: null },
    ];

    it('lists the θ of the validity band where the spread exceeds the threshold, for the same variationPercent', function () {
      const settingSummary = { setting: { initialCapacity: -3, variationPercent: 0.5 }, heldRange: [-1, 2] };

      expect(findDepartureAlerts(settingSummary, departureEffects)).to.deep.equal([-1, 2]);
    });

    it('lists nothing without validity band', function () {
      const settingSummary = { setting: { initialCapacity: -3, variationPercent: 0.5 }, heldRange: null };

      expect(findDepartureAlerts(settingSummary, departureEffects)).to.deep.equal([]);
    });
  });
});
