import { expect } from 'chai';

import {
  computeSuccessProbability,
  createAnswerPicker,
  createChallengePicker,
} from '../../../../../../../src/certification/evaluation/domain/services/simulation/pickers.js';
import { createSeededRandom } from '../../../../../../../src/certification/evaluation/domain/services/simulation/seeded-random.js';

const NUMBER_OF_DRAWS = 100_000;

function countFrequencies(values) {
  return values.reduce((counts, value) => ({ ...counts, [value]: (counts[value] ?? 0) + 1 / values.length }), {});
}

describe('Unit | Certification | Evaluation | Domain | Services | Simulation | pickers', function () {
  describe('#computeSuccessProbability', function () {
    it('is 0.5 when capacity equals difficulty', function () {
      expect(computeSuccessProbability({ capacity: 1, difficulty: 1, discriminant: 2 })).to.equal(0.5);
    });
  });

  describe('#createAnswerPicker', function () {
    it('succeeds with a frequency close to the 2PL probability', function () {
      const nextChallenge = { difficulty: 0, discriminant: 1.5 };
      const pickAnswerStatus = createAnswerPicker({ capacity: 1, nextRandom: createSeededRandom(1) });

      const answerStatuses = Array.from({ length: NUMBER_OF_DRAWS }, () => pickAnswerStatus({ nextChallenge }));

      const successFrequency = answerStatuses.filter((answerStatus) => answerStatus === 'ok').length / NUMBER_OF_DRAWS;
      expect(successFrequency).to.be.closeTo(computeSuccessProbability({ capacity: 1, ...nextChallenge }), 0.01);
    });
  });

  describe('#createChallengePicker', function () {
    it('picks like binaryTreeRandom: 51 %, then 25 %, then 12 %…', function () {
      const possibleChallenges = ['first', 'second', 'third', 'fourth'];
      const pickChallenge = createChallengePicker({
        probabilityToPickChallenge: 51,
        nextRandom: createSeededRandom(2),
      });

      const pickedChallenges = Array.from({ length: NUMBER_OF_DRAWS }, () => pickChallenge({ possibleChallenges }));

      const frequencies = countFrequencies(pickedChallenges);
      expect(frequencies.first).to.be.closeTo(0.51, 0.01);
      expect(frequencies.second).to.be.closeTo(0.49 * 0.51, 0.01);
      expect(frequencies.third).to.be.closeTo(0.49 * 0.49 * 0.51, 0.01);
      expect(frequencies.fourth).to.be.closeTo(0.49 * 0.49 * 0.49, 0.01);
    });

    it('returns the only challenge without drawing', function () {
      const pickChallenge = createChallengePicker({
        probabilityToPickChallenge: 51,
        nextRandom: () => {
          throw new Error('should not draw');
        },
      });

      expect(pickChallenge({ possibleChallenges: ['only'] })).to.equal('only');
      expect(pickChallenge({ possibleChallenges: [] })).to.be.undefined;
    });
  });
});
