import { expect } from 'chai';
import sinon from 'sinon';

import {
  FALLBACK_WARNING,
  muteFallbackWarnings,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/fallback-warnings.js';
import { FlashAssessmentAlgorithmSomeQuestionFromSkillListRule } from '../../../../../src/certification/evaluation/domain/models/FlashAssessmentAlgorithmSomeQuestionFromSkillListRule.js';
import { logger } from '../../../../../src/shared/infrastructure/utils/logger.js';

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | fallback-warnings', function () {
  describe('#muteFallbackWarnings', function () {
    it('mutes the fallback warning, counts it, and lets other warnings through', function () {
      const originalWarn = sinon.stub();
      const targetLogger = { warn: originalWarn };

      const fallbackWarnings = muteFallbackWarnings(targetLogger);
      targetLogger.warn(FALLBACK_WARNING);
      targetLogger.warn(FALLBACK_WARNING);
      targetLogger.warn({ cellKey: 'capacity=0' }, 'other warning');

      expect(fallbackWarnings.countMuted()).to.equal(2);
      expect(originalWarn).to.have.been.calledOnceWithExactly({ cellKey: 'capacity=0' }, 'other warning');
    });

    it('restores the original warn', function () {
      const originalWarn = sinon.stub();
      const targetLogger = { warn: originalWarn };

      muteFallbackWarnings(targetLogger).restore();

      expect(targetLogger.warn).to.equal(originalWarn);
    });

    it('mutes the warning really written by the algorithm rule (same message, shared logger)', function () {
      const sharedWarn = logger.warn;
      const fallbackWarnings = muteFallbackWarnings();
      try {
        const availableChallenges = [{ id: 'challenge1', skill: { id: 'skill1' } }];
        const possibleChallenges = FlashAssessmentAlgorithmSomeQuestionFromSkillListRule.execute({
          assessmentAnswers: [],
          availableChallenges,
          skills: [{ id: 'skillOutsideTheBank' }],
          questionNumberToPickFromSkillList: [1],
        });

        expect(possibleChallenges).to.deep.equal(availableChallenges);
        expect(fallbackWarnings.countMuted()).to.equal(1);
      } finally {
        fallbackWarnings.restore();
      }
      expect(logger.warn).to.equal(sharedWarn);
    });
  });
});
