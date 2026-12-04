import { logger } from '../../../shared/infrastructure/utils/logger.js';
import type { Answer } from './Answer.ts';
import type { Challenge } from './Challenge.ts';
import type { Skill } from './Skill.ts';

export class FlashAssessmentAlgorithmNonAnsweredSkillsRule {
  static isApplicable({ limitToOneQuestionPerTube }: { limitToOneQuestionPerTube: boolean }): boolean {
    return !limitToOneQuestionPerTube;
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
    const alreadyAnsweredSkillsIds = assessmentAnswers
      .map((answer) => this._findChallengeForAnswer(allChallenges, answer))
      .map((challenge) => challenge.skill.id);

    return availableChallenges.filter((challenge) => isNonAnsweredSkill(alreadyAnsweredSkillsIds, challenge.skill));
  }

  static _findChallengeForAnswer(challenges: Challenge[], answer: Answer): Challenge {
    const challengeAssociatedToAnswer = challenges.find((challenge) => challenge.id === answer.challengeId);
    if (!challengeAssociatedToAnswer) {
      logger.warn({ answer }, 'Cannot find a challenge associated to answer.challengeId');
    }
    return challengeAssociatedToAnswer as Challenge;
  }
}

function isNonAnsweredSkill(alreadyAnsweredSkillsIds: string[], skill: Skill): boolean {
  return !alreadyAnsweredSkillsIds.includes(skill.id);
}
