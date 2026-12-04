import type { Answer } from './Answer.ts';
import type { Challenge } from './Challenge.ts';
import type { Skill } from './Skill.ts';

export class FlashAssessmentAlgorithmOneQuestionPerTubeRule {
  static isApplicable({ limitToOneQuestionPerTube }: { limitToOneQuestionPerTube: boolean }): boolean {
    return limitToOneQuestionPerTube;
  }

  static execute({
    assessmentAnswers,
    allChallenges,
    availableChallenges,
  }: {
    assessmentAnswers: Answer[];
    allChallenges: Challenge[];
    availableChallenges: Challenge[];
  }): Challenge[] {
    const alreadyAnsweredTubeIds = assessmentAnswers.map(
      (answer) =>
        FlashAssessmentAlgorithmOneQuestionPerTubeRule._findChallengeForAnswer(allChallenges, answer).skill.tubeId,
    );

    return availableChallenges.filter((challenge) => isNonAnsweredTube(alreadyAnsweredTubeIds, challenge.skill));
  }

  static _findChallengeForAnswer(challenges: Challenge[], answer: Answer): Challenge {
    return challenges.find((challenge) => challenge.id === answer.challengeId) as Challenge;
  }
}

function isNonAnsweredTube(alreadyAnsweredTubeIds: string[], skill: Skill): boolean {
  return !alreadyAnsweredTubeIds.includes(skill.tubeId);
}
