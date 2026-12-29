import { expect } from 'chai';

import {
  buildPassationSeed,
  buildStreamSeed,
  createSeededRandom,
} from '../../../../../../../src/certification/evaluation/domain/services/simulation/seeded-random.js';

function drawNumbers(nextRandom, count) {
  return Array.from({ length: count }, () => nextRandom());
}

describe('Unit | Certification | Evaluation | Domain | Services | Simulation | seeded-random', function () {
  describe('#createSeededRandom', function () {
    it('gives the same sequence for the same seed', function () {
      expect(drawNumbers(createSeededRandom(42), 20)).to.deep.equal(drawNumbers(createSeededRandom(42), 20));
    });

    it('gives different sequences for different seeds', function () {
      expect(drawNumbers(createSeededRandom(42), 20)).not.to.deep.equal(drawNumbers(createSeededRandom(43), 20));
    });

    it('draws numbers in [0, 1[ with a mean close to 0.5', function () {
      const numbers = drawNumbers(createSeededRandom(7), 100_000);

      const mean = numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
      expect(numbers.every((number) => number >= 0 && number < 1)).to.be.true;
      expect(mean).to.be.closeTo(0.5, 0.01);
    });
  });

  describe('#buildPassationSeed', function () {
    it('is the same for the same true capacity and passation index', function () {
      expect(buildPassationSeed({ capacity: -2.5, passationIndex: 3 })).to.equal(
        buildPassationSeed({ capacity: -2.5, passationIndex: 3 }),
      );
    });

    it('differs for two true capacities or two passation indexes', function () {
      const referenceSeed = buildPassationSeed({ capacity: -2.5, passationIndex: 3 });

      expect(buildPassationSeed({ capacity: -2, passationIndex: 3 })).not.to.equal(referenceSeed);
      expect(buildPassationSeed({ capacity: -2.5, passationIndex: 4 })).not.to.equal(referenceSeed);
    });
  });

  describe('#buildStreamSeed', function () {
    it('gives one seed per stream', function () {
      const passationSeed = buildPassationSeed({ capacity: 0, passationIndex: 0 });

      expect(buildStreamSeed({ passationSeed, streamName: 'answers' })).not.to.equal(
        buildStreamSeed({ passationSeed, streamName: 'challenges' }),
      );
    });
  });
});
