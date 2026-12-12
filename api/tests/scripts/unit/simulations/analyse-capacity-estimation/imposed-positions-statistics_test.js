import { expect } from 'chai';

import { UNSERVED_CAUSES } from '../../../../../scripts/simulations/analyse-capacity-estimation/imposed-positions.js';
import {
  countUnservedByCause,
  summarizeImposedPositionsCell,
  summarizeServedPositions,
  summarizeTargetProfileCells,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/imposed-positions-statistics.js';
import { FAMILY_2_THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

const POSITIONS = [4, 9];
const CELL = { initialCapacity: -3, variationPercent: 0.5, targetProfileId: 'profil-1', capacity: 0 };
const NUMBER_OF_PASSATIONS = 40;

function buildPassation({ passationIndex, error, unservedPosition = null }) {
  return {
    cellKey: 'capacity=0_initialCapacity=-3_targetProfileId=profil-1_variationPercent=0.5',
    cell: { ...CELL },
    passationIndex,
    seed: 1000 + passationIndex,
    error,
    finalErrorRate: 0.5,
    profileSkillsSeen: 3,
    imposedPositions: POSITIONS.map((position) => ({
      position,
      served: position !== unservedPosition,
      cause: position === unservedPosition ? UNSERVED_CAUSES.GAP : null,
      difficulty: 0.5,
    })),
  };
}

// family 1 errors of ±0.2; family 2 errors moved away from 0 by the cost of each passation
function buildCell({ costOfPassation, unservedPassationIndex = null }) {
  const referenceErrors = Array.from({ length: NUMBER_OF_PASSATIONS }, (_, index) => (index % 2 === 0 ? 0.2 : -0.2));
  const referencePassationFeatures = referenceErrors.map((error, passationIndex) => ({
    passationIndex,
    seed: 1000 + passationIndex,
    error,
    finalErrorRate: 0.5,
  }));
  const passationFeatures = referenceErrors.map((referenceError, passationIndex) =>
    buildPassation({
      passationIndex,
      error: Math.sign(referenceError) * (Math.abs(referenceError) + costOfPassation(passationIndex)),
      unservedPosition: passationIndex === unservedPassationIndex ? 9 : null,
    }),
  );
  return summarizeImposedPositionsCell({
    passationFeatures,
    referencePassationFeatures,
    positions: POSITIONS,
    thresholds: FAMILY_2_THRESHOLDS,
  });
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | imposed-positions-statistics', function () {
  describe('#summarizeImposedPositionsCell', function () {
    it('passes a cell without cost, every position served and a good coverage', function () {
      const cellStatistics = buildCell({ costOfPassation: () => 0 });

      expect(cellStatistics.servedShare).to.equal(1);
      expect(cellStatistics.meanCost).to.equal(0);
      expect(cellStatistics.pairing).to.deep.equal({ numberOfPairs: 40, unpairedIndexes: [], seedMismatchIndexes: [] });
      expect(cellStatistics.verdicts).to.deep.equal({ 'H2.1': true, 'H2.2': true, 'H2.3': true });
      expect(cellStatistics.passed).to.be.true;
      expect(cellStatistics.undecidedHypotheses).to.be.empty;
    });

    it('accepts a small cost (0.05) by non-inferiority', function () {
      const cellStatistics = buildCell({ costOfPassation: (index) => (index % 4 < 2 ? 0.04 : 0.06) });

      expect(cellStatistics.meanCost).to.be.closeTo(0.05, 1e-9);
      expect(cellStatistics.costInterval[1]).to.be.below(0.1);
      expect(cellStatistics.verdicts['H2.2']).to.be.true;
    });

    it('fails H2.2 for a cost of 0.2', function () {
      const cellStatistics = buildCell({ costOfPassation: () => 0.2 });

      expect(cellStatistics.meanCost).to.be.closeTo(0.2, 1e-9);
      expect(cellStatistics.verdicts['H2.2']).to.be.false;
      expect(cellStatistics.failedHypotheses).to.deep.equal(['H2.2']);
      expect(cellStatistics.undecidedHypotheses).to.be.empty;
    });

    it('marks H2.2 undecided when the interval of the cost contains the margin', function () {
      const cellStatistics = buildCell({ costOfPassation: (index) => (index % 4 < 2 ? 0 : 0.2) });

      expect(cellStatistics.costInterval[0]).to.be.below(0.1);
      expect(cellStatistics.costInterval[1]).to.be.above(0.1);
      expect(cellStatistics.undecidedHypotheses).to.deep.equal(['H2.2']);
      // mean cost exactly on the margin: no number of passations would decide
      expect(cellStatistics.passationsToDecide).to.deep.equal({ 'H2.2': null });
    });

    it('does not send to the second round a cell already failed on H2.1, even with H2.2 undecided', function () {
      const cellStatistics = buildCell({
        costOfPassation: (index) => (index % 4 < 2 ? 0 : 0.2),
        unservedPassationIndex: 7,
      });

      expect(cellStatistics.verdicts['H2.1']).to.be.false;
      expect(cellStatistics.costInterval[0]).to.be.below(0.1);
      expect(cellStatistics.costInterval[1]).to.be.above(0.1);
      expect(cellStatistics.undecidedHypotheses).to.be.empty;
    });

    it('fails H2.1 with a single unserved position, and gives its position and cause', function () {
      const cellStatistics = buildCell({ costOfPassation: () => 0, unservedPassationIndex: 7 });

      expect(cellStatistics.servedShare).to.equal(79 / 80);
      expect(cellStatistics.verdicts['H2.1']).to.be.false;
      expect(cellStatistics.servedByPosition).to.deep.equal([
        { position: 4, reached: 40, served: 40, servedShare: 1 },
        { position: 9, reached: 40, served: 39, servedShare: 39 / 40 },
      ]);
      expect(cellStatistics.unservedByCause).to.deep.equal({ 'acquis-epuises': 0, ecart: 1, autre: 0 });
    });

    it('compares family 2 with family 1 on the paired passations only (bias, ±1, coverage)', function () {
      const cellStatistics = buildCell({ costOfPassation: () => 0.6 });

      expect(cellStatistics.family1).to.deep.equal({ n: 40, bias: 0, precisionShare: 1, coverage: 1 });
      expect(cellStatistics.family2.n).to.equal(40);
      expect(cellStatistics.family2.coverage).to.equal(1);
      expect(cellStatistics.family2.precisionShare).to.equal(1);
      expect(cellStatistics.profileSkillsSeen).to.deep.equal({ mean: 3, median: 3, q10: 3, q90: 3 });
    });

    it('reports passations without reference or with another seed, and leaves them out of the cost', function () {
      const passationFeatures = [0, 1, 2].map((passationIndex) => buildPassation({ passationIndex, error: 0.1 }));
      const referencePassationFeatures = [
        { passationIndex: 0, seed: 1000, error: 0.1, finalErrorRate: 0.5 },
        { passationIndex: 1, seed: 1, error: 0.1, finalErrorRate: 0.5 },
      ];

      const cellStatistics = summarizeImposedPositionsCell({
        passationFeatures,
        referencePassationFeatures,
        positions: POSITIONS,
        thresholds: FAMILY_2_THRESHOLDS,
      });

      expect(cellStatistics.pairing).to.deep.equal({
        numberOfPairs: 1,
        unpairedIndexes: [2],
        seedMismatchIndexes: [1],
      });
      expect(cellStatistics.family1.n).to.equal(1);
      expect(cellStatistics.family2.n).to.equal(1);
    });
  });

  describe('#summarizeServedPositions and #countUnservedByCause', function () {
    it('count the reached and served positions, and the unserved ones by cause', function () {
      const reachedPositions = [
        { position: 4, served: true, cause: null },
        { position: 4, served: false, cause: UNSERVED_CAUSES.EXHAUSTED_SKILLS },
        { position: 9, served: false, cause: UNSERVED_CAUSES.OTHER },
      ];

      expect(summarizeServedPositions(reachedPositions, [4, 9, 14])).to.deep.equal([
        { position: 4, reached: 2, served: 1, servedShare: 0.5 },
        { position: 9, reached: 1, served: 0, servedShare: 0 },
        { position: 14, reached: 0, served: 0, servedShare: null },
      ]);
      expect(countUnservedByCause(reachedPositions)).to.deep.equal({ 'acquis-epuises': 1, ecart: 0, autre: 1 });
    });
  });

  describe('#summarizeTargetProfileCells', function () {
    function buildCellResult(capacity, passed) {
      return {
        cell: { ...CELL, capacity },
        passed,
        failedHypotheses: passed ? [] : ['H2.1'],
      };
    }

    const CELLS_WITH_EDGE_FAILURES = [
      buildCellResult(2, false),
      buildCellResult(-1, true),
      buildCellResult(0, true),
      buildCellResult(1, true),
      buildCellResult(-2, false),
    ];

    it('accepts a profile whose cells all pass on the validity range of family 1', function () {
      const profileDecision = summarizeTargetProfileCells(
        [buildCellResult(-1, true), buildCellResult(0, true)],
        [-1, 0],
      );

      expect(profileDecision).to.deep.equal({
        targetProfileId: 'profil-1',
        setting: { initialCapacity: -3, variationPercent: 0.5 },
        acceptable: true,
        heldRange: [-1, 0],
        referenceRange: [-1, 0],
        failures: [],
      });
    });

    it('accepts a profile failing only outside the validity range of family 1, the failures listed out of the verdict', function () {
      const profileDecision = summarizeTargetProfileCells(CELLS_WITH_EDGE_FAILURES, [-1, 1]);

      expect(profileDecision).to.deep.equal({
        targetProfileId: 'profil-1',
        setting: { initialCapacity: -3, variationPercent: 0.5 },
        acceptable: true,
        heldRange: [-1, 1],
        referenceRange: [-1, 1],
        failures: [
          { capacity: -2, failedHypotheses: ['H2.1'], insideReferenceRange: false },
          { capacity: 2, failedHypotheses: ['H2.1'], insideReferenceRange: false },
        ],
      });
    });

    it('refuses a profile failing inside the validity range of family 1, or without such a range', function () {
      const failingInside = summarizeTargetProfileCells(CELLS_WITH_EDGE_FAILURES, [-2, 1]);
      const withoutReferenceRange = summarizeTargetProfileCells([buildCellResult(0, true)], null);

      expect(failingInside.acceptable).to.be.false;
      expect(failingInside.failures.map(({ insideReferenceRange }) => insideReferenceRange)).to.deep.equal([
        true,
        false,
      ]);
      expect(withoutReferenceRange.acceptable).to.be.false;
    });
  });
});
