import { expect } from 'chai';

import {
  selectSimulatedChallenges,
  toBankEntry,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/simulated-bank.js';

function buildChallenge({ id, difficulty, competenceId }) {
  return {
    id,
    difficulty,
    discriminant: 1,
    skill: { id: `skill-${id}`, competenceId, tubeId: `tube-${id}` },
  };
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | simulated-bank', function () {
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
