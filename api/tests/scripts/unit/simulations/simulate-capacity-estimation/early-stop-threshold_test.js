import { expect } from 'chai';

import {
  computeEarlyStopThreshold,
  computeMeanSuccessProbability,
  findCapacityForSuccessRate,
  selectEasiestChallenges,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/early-stop-threshold.js';

function buildChallenge(difficulty, discriminant = 1) {
  return { difficulty, discriminant };
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | early-stop-threshold', function () {
  describe('#selectEasiestChallenges', function () {
    it('keeps the share of lowest calibrated difficulties, rounded up', function () {
      const challenges = [5, -1, 3, -4, 0, 2, -2, 1, 4, -3, 6].map((difficulty) => buildChallenge(difficulty));

      const easiestChallenges = selectEasiestChallenges({ challenges, share: 0.1 });

      expect(easiestChallenges.map(({ difficulty }) => difficulty)).to.deep.equal([-4, -3]);
    });

    it('keeps at least one challenge, and refuses an empty bank', function () {
      expect(selectEasiestChallenges({ challenges: [buildChallenge(2)], share: 0.1 })).to.have.lengthOf(1);
      expect(() => selectEasiestChallenges({ challenges: [], share: 0.1 })).to.throw('empty bank');
    });

    it('does not modify the bank', function () {
      const challenges = [buildChallenge(2), buildChallenge(-1)];

      selectEasiestChallenges({ challenges, share: 0.5 });

      expect(challenges.map(({ difficulty }) => difficulty)).to.deep.equal([2, -1]);
    });
  });

  describe('#findCapacityForSuccessRate', function () {
    it('gives, for one challenge, the capacity computed by hand: b + ln(p / (1 − p)) / a', function () {
      const capacity = findCapacityForSuccessRate({ challenges: [buildChallenge(-2, 1.5)], successRate: 0.15 });

      expect(capacity).to.be.closeTo(-2 + Math.log(0.15 / 0.85) / 1.5, 1e-7);
    });

    it('gives, for several challenges, a capacity where their mean success probability is the rate', function () {
      const challenges = [buildChallenge(-3, 0.8), buildChallenge(-2.5, 1.4), buildChallenge(-1, 2)];

      const capacity = findCapacityForSuccessRate({ challenges, successRate: 0.15 });

      expect(computeMeanSuccessProbability({ challenges, capacity })).to.be.closeTo(0.15, 1e-6);
    });
  });

  describe('#computeEarlyStopThreshold', function () {
    it('gives θ_seuil with what the analysis checks', function () {
      const challenges = Array.from({ length: 20 }, (_, index) => buildChallenge(-5 + index * 0.5, 1));

      const earlyStopThreshold = computeEarlyStopThreshold({ challenges, easiestShare: 0.1, successRate: 0.15 });

      expect(earlyStopThreshold).to.deep.include({
        easiestShare: 0.1,
        successRate: 0.15,
        numberOfEasiestChallenges: 2,
        highestEasiestDifficulty: -4.5,
      });
      expect(
        computeMeanSuccessProbability({
          challenges: [buildChallenge(-5), buildChallenge(-4.5)],
          capacity: earlyStopThreshold.thetaThreshold,
        }),
      ).to.be.closeTo(0.15, 1e-6);
    });
  });
});
