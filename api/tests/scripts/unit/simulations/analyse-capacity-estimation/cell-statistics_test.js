import { expect } from 'chai';

import {
  findUndecidedHypotheses,
  isInSlopeZone,
  summarizeCell,
  summarizeCells,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/cell-statistics.js';
import { THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

const RUN_CONFIGURATION = { maximumAssessmentLength: 20, challengesBetweenSameCompetence: 6 };
const CONTEXT = { runConfiguration: RUN_CONFIGURATION, thresholds: THRESHOLDS };

function buildFeatures({ cell, error, finalErrorRate = 0.5, slope = 0.3 }) {
  return {
    cellKey: `capacity=${cell.capacity}_initialCapacity=${cell.initialCapacity}`,
    cell,
    error,
    finalErrorRate,
    slope,
    deltas: [1, 0.5],
    absoluteErrors: [2, Math.abs(error)],
  };
}

function buildCellFeatures({ cell, errors, finalErrorRate, slope }) {
  return errors.map((error) => buildFeatures({ cell, error, finalErrorRate, slope }));
}

// 200 errors alternating ±0.3: bias 0, all |error| < 1, all within 1.96 × 0.5
const GOOD_ERRORS = Array.from({ length: 200 }, (_, index) => (index % 2 === 0 ? 0.3 : -0.3));

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | cell-statistics', function () {
  describe('#isInSlopeZone', function () {
    it('judges H1.5 only when |θ − start| < 5', function () {
      expect(
        isInSlopeZone({ cell: { initialCapacity: -3, capacity: 1.5 }, runConfiguration: {}, thresholds: THRESHOLDS }),
      ).to.be.true;
      expect(
        isInSlopeZone({ cell: { initialCapacity: -3, capacity: 2 }, runConfiguration: {}, thresholds: THRESHOLDS }),
      ).to.be.false;
      expect(isInSlopeZone({ cell: { capacity: 0 }, runConfiguration: {}, thresholds: THRESHOLDS })).to.be.false;
    });
  });

  describe('#findUndecidedHypotheses', function () {
    it('lists the hypotheses whose interval contains a threshold', function () {
      expect(
        findUndecidedHypotheses(
          {
            biasInterval: [0.2, 0.3],
            precisionLowerBound: 0.86,
            precisionInterval: [0.85, 0.95],
            coverageInterval: [0.88, 0.95],
          },
          THRESHOLDS,
        ),
      ).to.deep.equal(['H1.1']);
      expect(
        findUndecidedHypotheses(
          {
            biasInterval: [-0.1, 0.1],
            precisionLowerBound: 0.76,
            precisionInterval: [0.75, 0.9],
            coverageInterval: [0.92, 0.96],
          },
          THRESHOLDS,
        ),
      ).to.deep.equal(['H1.2']);
    });

    it('does not list H1.2 when its one-sided lower bound passes, even if the two-sided interval contains 0.8', function () {
      expect(
        findUndecidedHypotheses(
          {
            biasInterval: [-0.1, 0.1],
            precisionLowerBound: 0.805,
            precisionInterval: [0.799, 0.9],
            coverageInterval: [0.92, 0.96],
          },
          THRESHOLDS,
        ),
      ).to.deep.equal([]);
    });

    it('does not list H1.2 when the whole interval is below 0.8 (failed)', function () {
      expect(
        findUndecidedHypotheses(
          {
            biasInterval: [-0.1, 0.1],
            precisionLowerBound: 0.6,
            precisionInterval: [0.58, 0.75],
            coverageInterval: [0.92, 0.96],
          },
          THRESHOLDS,
        ),
      ).to.deep.equal([]);
    });
  });

  describe('#summarizeCell', function () {
    it('passes H1.1 and H1.2 for an unbiased, precise cell, and gives its indicators', function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 0 };

      const statistics = summarizeCell(buildCellFeatures({ cell, errors: GOOD_ERRORS, finalErrorRate: 0.5 }), CONTEXT);

      expect(statistics).to.deep.include({ n: 200, bias: 0, precisionShare: 1, coverage: 1, inSlopeZone: true });
      expect(statistics.verdicts['H1.1']).to.be.true;
      expect(statistics.verdicts['H1.2']).to.be.true;
      expect(statistics.verdicts['H1.5']).to.be.true;
      expect(statistics.meanSquaredError).to.be.closeTo(0.09, 1e-3);
      expect(statistics.meanDeltaByQuestion).to.deep.equal([1, 0.5]);
    });

    it('passes H1.3 when the coverage interval overlaps the bounds', function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 0 };
      const errors = Array.from({ length: 200 }, (_, index) => (index < 176 ? 0 : 2));

      const statistics = summarizeCell(buildCellFeatures({ cell, errors, finalErrorRate: 1 / 1.96 }), CONTEXT);

      expect(statistics.coverage).to.equal(0.88);
      expect(statistics.coverageInterval[0]).to.be.below(0.9);
      expect(statistics.coverageInterval[1]).to.be.above(0.9);
      expect(statistics.verdicts['H1.3']).to.be.true;
      expect(statistics.undecidedHypotheses).not.to.include('H1.3');
    });

    it('fails H1.3 when errorRate overstates the uncertainty (coverage 100 %, above 98 %)', function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 0 };

      const statistics = summarizeCell(buildCellFeatures({ cell, errors: GOOD_ERRORS, finalErrorRate: 0.5 }), CONTEXT);

      expect(statistics.verdicts['H1.3']).to.be.false;
      expect(statistics.passed).to.be.false;
      expect(statistics.failedHypotheses).to.deep.equal(['H1.3']);
      expect(statistics.undecidedHypotheses).to.deep.equal([]);
    });

    it('fails H1.1 for a biased cell', function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: -7 };
      const biasedErrors = GOOD_ERRORS.map((error) => error + 0.6);

      const statistics = summarizeCell(buildCellFeatures({ cell, errors: biasedErrors }), CONTEXT);

      expect(statistics.bias).to.be.closeTo(0.6, 1e-9);
      expect(statistics.verdicts['H1.1']).to.be.false;
      expect(statistics.failedHypotheses).to.include('H1.1');
    });

    it('gives no H1.5 verdict outside the zone', function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 7 };

      const statistics = summarizeCell(buildCellFeatures({ cell, errors: GOOD_ERRORS, slope: 1.2 }), CONTEXT);

      expect(statistics.inSlopeZone).to.be.false;
      expect(statistics.verdicts['H1.5']).to.be.null;
    });
  });

  describe('#summarizeCells', function () {
    it('gives one summary per cell', function () {
      const firstCell = { initialCapacity: -3, variationPercent: 0.5, capacity: 0 };
      const secondCell = { initialCapacity: -3, variationPercent: 0.5, capacity: 1 };

      const cellStatistics = summarizeCells(
        [
          ...buildCellFeatures({ cell: firstCell, errors: [0.1, -0.1, 0.2] }),
          ...buildCellFeatures({ cell: secondCell, errors: [0.3, 0.1] }),
        ],
        CONTEXT,
      );

      expect(cellStatistics.map(({ cell, n }) => [cell.capacity, n])).to.deep.equal([
        [0, 3],
        [1, 2],
      ]);
    });
  });
});
