import { expect } from 'chai';

import {
  buildCellsToComplete,
  chooseRetainedSetting,
  computeDepartureSpreads,
  findHeldCapacityRange,
  summarizeSetting,
  toSetting,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/decisions.js';
import { THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';
import { parseCellsToComplete } from '../../../../../scripts/simulations/simulate-capacity-estimation/run-parameters.js';

const CURRENT_SETTING = { initialCapacity: -3, variationPercent: 0.5 };

function buildCellStatistics({ initialCapacity = -3, variationPercent = 0.5, capacity, passed = true, ...rest }) {
  return {
    cellKey: `capacity=${capacity}_initialCapacity=${initialCapacity}_variationPercent=${variationPercent}`,
    cell: { initialCapacity, variationPercent, capacity },
    passed,
    failedHypotheses: passed ? [] : ['H1.1'],
    undecidedHypotheses: [],
    inSlopeZone: false,
    verdicts: { 'H1.5': null },
    meanSquaredError: 0.1,
    bias: 0,
    ...rest,
  };
}

function buildSettingSummary(overrides) {
  return {
    settingKey: 'setting',
    isCurrent: false,
    heldRange: null,
    heldRangeWidth: null,
    meanSquaredErrorInRange: null,
    ...overrides,
  };
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | decisions', function () {
  describe('#toSetting', function () {
    it('keeps every parameter except the true capacity', function () {
      expect(toSetting({ initialCapacity: -3, variationPercent: 0.5, capacity: 2 })).to.deep.equal({
        initialCapacity: -3,
        variationPercent: 0.5,
      });
    });
  });

  describe('#buildCellsToComplete', function () {
    it('lists the undecided cells, in the format read by the second round', function () {
      const cellStatistics = [
        buildCellStatistics({ capacity: 0, undecidedHypotheses: ['H1.3'] }),
        buildCellStatistics({ capacity: 1 }),
        buildCellStatistics({ capacity: 2, undecidedHypotheses: ['H1.1', 'H1.3'] }),
      ];

      const cellsToComplete = buildCellsToComplete(cellStatistics);

      expect(cellsToComplete.cells).to.deep.equal([
        { cellKey: cellStatistics[0].cellKey, undecidedHypotheses: ['H1.3'] },
        { cellKey: cellStatistics[2].cellKey, undecidedHypotheses: ['H1.1', 'H1.3'] },
      ]);
      expect(parseCellsToComplete(cellsToComplete)).to.deep.equal([
        cellStatistics[0].cellKey,
        cellStatistics[2].cellKey,
      ]);
    });
  });

  describe('#findHeldCapacityRange', function () {
    it('gives the largest passed range around θ = 0', function () {
      const cells = [-1.5, -1, -0.5, 0, 0.5, 1].map((capacity) =>
        buildCellStatistics({ capacity, passed: capacity !== -1.5 && capacity !== 1 }),
      );

      expect(findHeldCapacityRange(cells)).to.deep.equal([-1, 0.5]);
    });

    it('gives null when θ = 0 fails', function () {
      expect(findHeldCapacityRange([buildCellStatistics({ capacity: 0, passed: false })])).to.be.null;
    });
  });

  describe('#summarizeSetting', function () {
    it('summarizes the validity band, failures and H1.5 in its zone', function () {
      const cells = [
        buildCellStatistics({ capacity: -1, passed: false, failedHypotheses: ['H1.3'] }),
        buildCellStatistics({ capacity: 0, inSlopeZone: true, verdicts: { 'H1.5': true }, meanSquaredError: 0.2 }),
        buildCellStatistics({ capacity: 1, inSlopeZone: true, verdicts: { 'H1.5': false }, meanSquaredError: 0.4 }),
      ];

      expect(summarizeSetting(cells, CURRENT_SETTING)).to.deep.equal({
        settingKey: 'initialCapacity=-3_variationPercent=0.5',
        setting: { initialCapacity: -3, variationPercent: 0.5 },
        isCurrent: true,
        heldRange: [0, 1],
        heldRangeWidth: 1,
        meanSquaredErrorInRange: 0.3,
        failures: [{ capacity: -1, failedHypotheses: ['H1.3'] }],
        slopeHeld: { held: 1, zone: 2 },
      });
    });
  });

  describe('#chooseRetainedSetting', function () {
    it('takes the largest validity band, even over the current setting', function () {
      const settings = [
        buildSettingSummary({ settingKey: 'current', isCurrent: true, heldRange: [-2, 2], heldRangeWidth: 4 }),
        buildSettingSummary({ settingKey: 'wider', heldRange: [-5, 6], heldRangeWidth: 11 }),
      ];

      expect(chooseRetainedSetting(settings)).to.deep.include({ settingKey: 'wider', ruleStep: 1 });
    });

    it('keeps the current setting on a tie, whatever the mean squared error', function () {
      const settings = [
        buildSettingSummary({
          settingKey: 'other',
          heldRange: [-4, 5],
          heldRangeWidth: 9,
          meanSquaredErrorInRange: 0.1,
        }),
        buildSettingSummary({
          settingKey: 'current',
          isCurrent: true,
          heldRange: [-4, 5],
          heldRangeWidth: 9,
          meanSquaredErrorInRange: 0.3,
        }),
      ];

      expect(chooseRetainedSetting(settings)).to.deep.include({ settingKey: 'current', ruleStep: 2 });
    });

    it('otherwise breaks a tie with the smallest mean squared error', function () {
      const settings = [
        buildSettingSummary({
          settingKey: 'first',
          heldRange: [-5, 5],
          heldRangeWidth: 10,
          meanSquaredErrorInRange: 0.3,
        }),
        buildSettingSummary({
          settingKey: 'second',
          heldRange: [-4, 6],
          heldRangeWidth: 10,
          meanSquaredErrorInRange: 0.2,
        }),
        buildSettingSummary({ settingKey: 'current', isCurrent: true, heldRange: [-2, 2], heldRangeWidth: 4 }),
      ];

      expect(chooseRetainedSetting(settings)).to.deep.include({ settingKey: 'second', ruleStep: 3 });
    });

    it('retains nothing when no setting holds θ = 0', function () {
      expect(chooseRetainedSetting([buildSettingSummary({ isCurrent: true })])).to.deep.equal({
        settingKey: null,
        ruleStep: null,
        reason: 'Aucun paramétrage ne tient θ = 0 : rien à retenir',
      });
    });
  });

  describe('#computeDepartureSpreads', function () {
    it('gives the spread of the biases between starting capacities, at the same θ and variationPercent', function () {
      const cells = [
        buildCellStatistics({ initialCapacity: -3, capacity: 0, bias: 0.1 }),
        buildCellStatistics({ initialCapacity: 3, capacity: 0, bias: -0.2 }),
        buildCellStatistics({ initialCapacity: -3, variationPercent: 0, capacity: 0, bias: 0 }),
      ];

      expect(computeDepartureSpreads(cells, THRESHOLDS)).to.deep.equal([
        { groupKey: 'capacity=0_variationPercent=0.5', capacity: 0, spread: 0.3, withinThreshold: false },
        { groupKey: 'capacity=0_variationPercent=0', capacity: 0, spread: 0, withinThreshold: true },
      ]);
    });
  });
});
