import { FlashAssessmentAlgorithm } from '../../../../../../src/irt-engine/domain/models/FlashAssessmentAlgorithm.ts';
import { FlashAssessmentAlgorithmRuleEngine } from '../../../../../../src/irt-engine/domain/models/FlashAssessmentAlgorithmRuleEngine.ts';

export const buildFlashAssessmentAlgorithm = ({ flashAlgorithmImplementation, configuration, ruleEngine }) => {
  return new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation,
    configuration,
    ruleEngine: ruleEngine ?? new FlashAssessmentAlgorithmRuleEngine([], {}),
  });
};
