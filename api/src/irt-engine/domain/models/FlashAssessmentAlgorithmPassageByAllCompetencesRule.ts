import type { Answer } from './Answer.ts';
import type { Challenge } from './Challenge.ts';

export class FlashAssessmentAlgorithmPassageByAllCompetencesRule {
  static isApplicable({ enablePassageByAllCompetences }: { enablePassageByAllCompetences: boolean }): boolean {
    return enablePassageByAllCompetences;
  }

  static execute({
    allChallenges,
    assessmentAnswers,
    availableChallenges,
  }: {
    allChallenges: Challenge[];
    assessmentAnswers: Answer[];
    availableChallenges: Challenge[];
  }): Challenge[] {
    return this._filterAlreadyAnsweredCompetences({
      assessmentAnswers,
      availableChallenges,
      allChallenges,
    });
  }

  static _filterAlreadyAnsweredCompetences({
    assessmentAnswers,
    allChallenges,
    availableChallenges,
  }: {
    assessmentAnswers: Answer[];
    allChallenges: Challenge[];
    availableChallenges: Challenge[];
  }): Challenge[] {
    const answeredCompetenceIds = assessmentAnswers.map(
      ({ challengeId }) =>
        (allChallenges.find((challenge) => challenge.id === challengeId) as Challenge).skill.competenceId,
    );

    const remainingChallenges = allChallenges.filter(
      (challenge) => !answeredCompetenceIds.includes(challenge.skill.competenceId),
    );

    if (remainingChallenges.length === 0) return availableChallenges;

    return remainingChallenges;
  }
}
