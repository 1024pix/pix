import { FlashAssessmentAlgorithm } from '../../../../../../src/irt-engine/domain/models/FlashAssessmentAlgorithm.js';
import { FlashAssessmentAlgorithmRuleEngine } from '../../../../../../src/irt-engine/domain/models/FlashAssessmentAlgorithmRuleEngine.js';

export const buildFlashAssessmentAlgorithm = ({ flashAlgorithmImplementation, configuration, ruleEngine }) => {
  return new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation,
    configuration,
    ruleEngine: ruleEngine ?? new FlashAssessmentAlgorithmRuleEngine([], {}),
  });
};
