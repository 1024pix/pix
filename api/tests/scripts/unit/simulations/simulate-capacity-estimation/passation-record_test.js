import { expect } from 'chai';

import { toPassationRecord } from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-record.js';

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | passation-record', function () {
  describe('#toPassationRecord', function () {
    it('keeps the passation context and one entry per answer', function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 1 };
      const simulationReport = [
        {
          challenge: {
            id: 'challenge1',
            difficulty: -1.2,
            discriminant: 1.4,
            skill: { id: 'skill1', competenceId: 'competence1', tubeId: 'tube1' },
          },
          answerStatus: 'ok',
          capacity: -1.8,
          errorRate: 1.1,
          reward: 0.2,
          numberOfAvailableChallenges: 4,
        },
      ];

      const passationRecord = toPassationRecord({
        simulationId: 'simulation-uuid',
        planName: 'famille-1',
        versionId: 12,
        cell,
        passationIndex: 3,
        seed: 123,
        simulationReport,
      });

      expect(passationRecord).to.deep.equal({
        simulationId: 'simulation-uuid',
        planName: 'famille-1',
        versionId: 12,
        cell,
        passationIndex: 3,
        seed: 123,
        answers: [
          {
            challengeId: 'challenge1',
            skillId: 'skill1',
            competenceId: 'competence1',
            difficulty: -1.2,
            discriminant: 1.4,
            answerStatus: 'ok',
            estimatedCapacity: -1.8,
            errorRate: 1.1,
            numberOfAvailableChallenges: 4,
          },
        ],
      });
      expect(passationRecord.cell).not.to.equal(cell);
    });
  });
});
