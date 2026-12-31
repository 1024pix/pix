import { FlashAssessmentAlgorithm } from '../../../../../../src/cat-irt/domain/models/FlashAssessmentAlgorithm.ts';
import { FlashAssessmentAlgorithmRuleEngine } from '../../../../../../src/cat-irt/domain/models/FlashAssessmentAlgorithmRuleEngine.ts';

export const buildFlashAssessmentAlgorithm = ({ flashAlgorithmImplementation, configuration, ruleEngine }) => {
  return new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation,
    configuration,
    ruleEngine: ruleEngine ?? new FlashAssessmentAlgorithmRuleEngine([], {}),
  });
};
