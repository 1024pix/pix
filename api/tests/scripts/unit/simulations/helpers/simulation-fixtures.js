import { CalibratedChallenge } from '../../../../../src/certification/evaluation/domain/models/CalibratedChallenge.js';
import { CalibratedChallengeSkill } from '../../../../../src/certification/evaluation/domain/models/CalibratedChallengeSkill.js';

const NUMBER_OF_COMPETENCES = 8;
const CHALLENGES_PER_COMPETENCE = 8;

export const FAMILY_1_OVERRIDES = Object.freeze({
  maximumAssessmentLength: 20,
  challengesBetweenSameCompetence: 6,
  limitToOneQuestionPerTube: false,
  enablePassageByAllCompetences: false,
  defaultProbabilityToPickChallenge: 51,
  questionNumberToPickFromSkillList: null,
});

export const VERSION_CONFIGURATION = Object.freeze({
  maximumAssessmentLength: 32,
  challengesBetweenSameCompetence: 2,
  limitToOneQuestionPerTube: true,
  enablePassageByAllCompetences: true,
  variationPercent: 0.5,
  defaultCandidateCapacity: -3,
  defaultProbabilityToPickChallenge: 51,
});

/**
 * Small calibrated bank for tests: 8 competences × 8 challenges, difficulties from −6 to 6.
 * @returns {CalibratedChallenge[]}
 */
export function buildChallengeBank() {
  return Array.from({ length: NUMBER_OF_COMPETENCES * CHALLENGES_PER_COMPETENCE }, (_, challengeIndex) => {
    const competenceIndex = challengeIndex % NUMBER_OF_COMPETENCES;
    return new CalibratedChallenge({
      id: `challenge${challengeIndex}`,
      difficulty: -6 + (12 * challengeIndex) / (NUMBER_OF_COMPETENCES * CHALLENGES_PER_COMPETENCE),
      discriminant: 1 + (challengeIndex % 3) * 0.3,
      blindnessCompatibility: 'OK',
      colorBlindnessCompatibility: 'OK',
      skill: new CalibratedChallengeSkill({
        id: `skill${challengeIndex}`,
        name: `@skill${challengeIndex}`,
        competenceId: `competence${competenceIndex}`,
        tubeId: `tube${challengeIndex}`,
      }),
    });
  });
}
