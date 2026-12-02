import { expect } from 'chai';

import {
  selectSimulatedChallenges,
  summarizeBank,
  toBankEntry,
  toDifficultyBandStart,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/bank-summary.js';

function buildChallenge({ id, difficulty, competenceId }) {
  return {
    id,
    difficulty,
    discriminant: 1,
    skill: { id: `skill-${id}`, competenceId, tubeId: `tube-${id}` },
  };
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | bank-summary', function () {
  describe('#toBankEntry', function () {
    it('keeps calibration, skill, competence and tube', function () {
      expect(toBankEntry(buildChallenge({ id: 'c1', difficulty: -2, competenceId: 'comp1' }))).to.deep.equal({
        challengeId: 'c1',
        difficulty: -2,
        discriminant: 1,
        skillId: 'skill-c1',
        competenceId: 'comp1',
        tubeId: 'tube-c1',
      });
    });
  });

  describe('#toDifficultyBandStart', function () {
    it('rounds down to the band width', function () {
      expect(toDifficultyBandStart(-2.3, 1)).to.equal(-3);
      expect(toDifficultyBandStart(1.7, 0.5)).to.equal(1.5);
    });
  });

  describe('#summarizeBank', function () {
    it('counts challenges by competence and difficulty band', function () {
      const challenges = [
        buildChallenge({ id: 'c1', difficulty: -2.5, competenceId: 'comp2' }),
        buildChallenge({ id: 'c2', difficulty: -2.1, competenceId: 'comp2' }),
        buildChallenge({ id: 'c3', difficulty: 1.2, competenceId: 'comp2' }),
        buildChallenge({ id: 'c4', difficulty: 0.4, competenceId: 'comp1' }),
      ];

      expect(summarizeBank(challenges)).to.deep.equal({
        totalChallenges: 4,
        competences: [
          { competenceId: 'comp1', count: 1, difficultyBands: [{ from: 0, to: 1, count: 1 }] },
          {
            competenceId: 'comp2',
            count: 3,
            difficultyBands: [
              { from: -3, to: -2, count: 2 },
              { from: 1, to: 2, count: 1 },
            ],
          },
        ],
      });
    });
  });

  describe('#selectSimulatedChallenges', function () {
    const challenges = [
      { id: 'accessible', isAccessible: true },
      { id: 'not-accessible', isAccessible: false },
    ];

    it('keeps every challenge without accessibility adjustment', function () {
      expect(selectSimulatedChallenges(challenges, { accessibilityAdjustmentNeeded: false })).to.equal(challenges);
    });

    it('keeps only the accessible challenges with an accessibility adjustment, like the use case', function () {
      expect(
        selectSimulatedChallenges(challenges, { accessibilityAdjustmentNeeded: true }).map(({ id }) => id),
      ).to.deep.equal(['accessible']);
    });
  });
});
