import { logger } from '../../../shared/infrastructure/utils/logger.js';
import type { Answer } from './Answer.ts';
import type { Challenge } from './Challenge.ts';

export class FlashAssessmentAlgorithmChallengesBetweenCompetencesRule {
  static isApplicable({ challengesBetweenSameCompetence }: { challengesBetweenSameCompetence: number }): boolean {
    return challengesBetweenSameCompetence > 0;
  }

  static execute({
    allChallenges,
    assessmentAnswers,
    availableChallenges,
    challengesBetweenSameCompetence,
  }: {
    allChallenges: Challenge[];
    assessmentAnswers: Answer[];
    availableChallenges: Challenge[];
    challengesBetweenSameCompetence: number;
  }): Challenge[] {
    const lastCompetenceIds = FlashAssessmentAlgorithmChallengesBetweenCompetencesRule._getLastAnswersCompetenceIds(
      assessmentAnswers,
      allChallenges,
      challengesBetweenSameCompetence,
    );

    const challengesWithNoRecentlyAnsweredCompetence = availableChallenges.filter(
      (availableChallenge) => !lastCompetenceIds.includes(availableChallenge.skill.competenceId),
    );

    return challengesWithNoRecentlyAnsweredCompetence.length > 0
      ? challengesWithNoRecentlyAnsweredCompetence
      : availableChallenges;
  }

  static _getLastAnswersCompetenceIds(
    assessmentAnswers: Answer[],
    allChallenges: Challenge[],
    numberOfAnswers: number,
  ): string[] {
    const lastAnswers = assessmentAnswers.slice(-numberOfAnswers);
    return lastAnswers.map((answer) => {
      const challenge = FlashAssessmentAlgorithmChallengesBetweenCompetencesRule._findChallengeForAnswer(
        allChallenges,
        answer,
      );
      return challenge.skill.competenceId;
    });
  }

  static _findChallengeForAnswer(challenges: Challenge[], answer: Answer): Challenge {
    const challengeAssociatedToAnswer = challenges.find((challenge) => challenge.id === answer.challengeId);
    if (!challengeAssociatedToAnswer) {
      logger.warn({ answer }, 'Cannot find a challenge associated to answer.challengeId');
    }
    return challengeAssociatedToAnswer as Challenge;
  }
}
