import { expect } from 'chai';

import { createSeededPassationPickers } from '../../../../../../../src/certification/evaluation/domain/services/simulation/seeded-passation-pickers.js';
import { buildPassationSeed } from '../../../../../../../src/certification/evaluation/domain/services/simulation/seeded-random.js';

const CHALLENGES = Array.from({ length: 10 }, (_, index) => ({
  id: `challenge${index}`,
  difficulty: index - 5,
  discriminant: 1.5,
}));

function drawPassation({ capacity, passationIndex }) {
  const { seed, pickAnswerStatus, pickChallenge } = createSeededPassationPickers({
    capacity,
    passationIndex,
    probabilityToPickChallenge: 51,
  });
  const draws = Array.from({ length: 5 }, () => {
    const challenge = pickChallenge({ possibleChallenges: CHALLENGES });
    return `${challenge.id}:${pickAnswerStatus({ nextChallenge: challenge })}`;
  });
  return { seed, draws };
}

describe('Unit | Certification | Evaluation | Domain | Services | Simulation | seeded-passation-pickers', function () {
  describe('#createSeededPassationPickers', function () {
    it('gives the passation seed of the capacity and passation index', function () {
      const { seed } = drawPassation({ capacity: 1.5, passationIndex: 7 });

      expect(seed).to.equal(buildPassationSeed({ capacity: 1.5, passationIndex: 7 }));
    });

    it('replays the same draws for the same capacity and passation index', function () {
      const firstDraws = drawPassation({ capacity: 1.5, passationIndex: 7 });
      const secondDraws = drawPassation({ capacity: 1.5, passationIndex: 7 });

      expect(secondDraws).to.deep.equal(firstDraws);
    });

    it('gives other draws for another passation index', function () {
      const firstDraws = drawPassation({ capacity: 1.5, passationIndex: 7 });
      const otherDraws = drawPassation({ capacity: 1.5, passationIndex: 8 });

      expect(otherDraws.draws).not.to.deep.equal(firstDraws.draws);
    });
  });
});
