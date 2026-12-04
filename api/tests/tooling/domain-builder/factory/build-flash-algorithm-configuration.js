import { FlashAssessmentAlgorithmConfiguration } from '../../../../src/irt-engine/domain/models/FlashAssessmentAlgorithmConfiguration.ts';

export const buildFlashAlgorithmConfiguration = ({
  maximumAssessmentLength = 32,
  challengesBetweenSameCompetence = 2,
  limitToOneQuestionPerTube = false,
  enablePassageByAllCompetences = false,
  variationPercent = 0.25,
  defaultCandidateCapacity = -3,
  defaultProbabilityToPickChallenge = 51,
} = {}) => {
  return new FlashAssessmentAlgorithmConfiguration({
    maximumAssessmentLength,
    challengesBetweenSameCompetence,
    limitToOneQuestionPerTube,
    enablePassageByAllCompetences,
    variationPercent,
    defaultCandidateCapacity,
    defaultProbabilityToPickChallenge,
  });
};
