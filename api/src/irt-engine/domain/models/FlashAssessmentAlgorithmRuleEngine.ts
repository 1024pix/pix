import type { Answer } from './Answer.ts';
import type { Challenge } from './Challenge.ts';

type RuleConfiguration = {
  limitToOneQuestionPerTube: boolean;
  challengesBetweenSameCompetence: number;
  enablePassageByAllCompetences: boolean;
};

type Rule = {
  isApplicable(params: RuleConfiguration & { answers: Answer[] }): boolean;
  execute(
    params: {
      assessmentAnswers: Answer[];
      allChallenges: Challenge[];
      availableChallenges: Challenge[];
    } & RuleConfiguration,
  ): Challenge[];
};

export class FlashAssessmentAlgorithmRuleEngine {
  private _availableRules: Rule[];
  private readonly _configuration: RuleConfiguration;

  constructor(availableRules: Rule[], configuration: RuleConfiguration) {
    this._availableRules = availableRules;
    this._configuration = configuration;
  }

  execute({
    assessmentAnswers,
    allChallenges,
  }: {
    assessmentAnswers: Answer[];
    allChallenges: Challenge[];
  }): Challenge[] {
    const applicableRules = this._getApplicableRules({
      answers: assessmentAnswers,
    });

    return applicableRules.reduce((availableChallenges, rule) => {
      return rule.execute({ assessmentAnswers, allChallenges, availableChallenges, ...this._configuration });
    }, allChallenges);
  }

  _getApplicableRules({ answers }: { answers: Answer[] }): Rule[] {
    return this._availableRules.filter((rule) =>
      rule.isApplicable({
        answers,
        ...this._configuration,
      }),
    );
  }
}
