import { expect } from 'chai';

import { summarizePreliminaryChecks } from '../../../../../scripts/simulations/analyse-capacity-estimation/preliminary-checks.js';

function buildFeatures({
  capacity,
  passationIndex = 0,
  length = 20,
  isShort = false,
  gapViolations = 0,
  minimumAvailableChallenges = 30,
}) {
  return {
    cellKey: `capacity=${capacity}`,
    cell: { capacity },
    passationIndex,
    length,
    isShort,
    gapViolations,
    minimumAvailableChallenges,
  };
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | preliminary-checks', function () {
  it('reports short passations, lifted competence gaps and available challenges', function () {
    const passationFeatures = [
      buildFeatures({ capacity: -7, passationIndex: 0, gapViolations: 4, minimumAvailableChallenges: 2 }),
      buildFeatures({
        capacity: -7,
        passationIndex: 1,
        length: 18,
        isShort: true,
        gapViolations: 2,
        minimumAvailableChallenges: 1,
      }),
      buildFeatures({ capacity: 0, passationIndex: 0, minimumAvailableChallenges: 25 }),
      buildFeatures({ capacity: 0, passationIndex: 1, minimumAvailableChallenges: 30 }),
    ];

    const preliminaryChecks = summarizePreliminaryChecks(passationFeatures);

    expect(preliminaryChecks).to.deep.equal({
      numberOfPassations: 4,
      passationsPerCell: { numberOfCells: 2, minimum: 2, maximum: 2 },
      shortPassations: { count: 1, share: 0.25, cellKeys: ['capacity=-7'] },
      competenceGap: {
        checkedAnswers: 78,
        violations: 6,
        share: 0.0769,
        byCapacity: [
          { capacity: -7, share: 0.1579 },
          { capacity: 0, share: 0 },
        ],
      },
      minimumAvailableChallengesByCapacity: [
        { capacity: -7, minimum: 1 },
        { capacity: 0, minimum: 25 },
      ],
    });
  });

  it('ignores passations whose competence gap is unknown', function () {
    const preliminaryChecks = summarizePreliminaryChecks([buildFeatures({ capacity: 0, gapViolations: null })]);

    expect(preliminaryChecks.competenceGap).to.deep.equal({
      checkedAnswers: 0,
      violations: 0,
      share: 0,
      byCapacity: [],
    });
  });

  it('handles an empty analysis', function () {
    expect(summarizePreliminaryChecks([])).to.deep.include({
      numberOfPassations: 0,
      passationsPerCell: { numberOfCells: 0, minimum: 0, maximum: 0 },
    });
  });
});
