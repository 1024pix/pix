import { AssessmentLackOfChallengesError } from '../../../shared/domain/errors.js';
import type { Answer } from './Answer.ts';
import type { Challenge } from './Challenge.ts';
import { FlashAssessmentAlgorithmChallengesBetweenCompetencesRule } from './FlashAssessmentAlgorithmChallengesBetweenCompetencesRule.ts';
import type { FlashAssessmentAlgorithmConfiguration } from './FlashAssessmentAlgorithmConfiguration.ts';
import { FlashAssessmentAlgorithmNonAnsweredSkillsRule } from './FlashAssessmentAlgorithmNonAnsweredSkillsRule.ts';
import { FlashAssessmentAlgorithmOneQuestionPerTubeRule } from './FlashAssessmentAlgorithmOneQuestionPerTubeRule.ts';
import { FlashAssessmentAlgorithmPassageByAllCompetencesRule } from './FlashAssessmentAlgorithmPassageByAllCompetencesRule.ts';
import { FlashAssessmentAlgorithmRuleEngine } from './FlashAssessmentAlgorithmRuleEngine.ts';

interface FlashAlgorithmImplementation {
  getPossibleNextChallenges(params: { availableChallenges: Challenge[]; capacity: number }): Challenge[];
  getCapacityAndErrorRate(params: {
    allAnswers: Answer[];
    challenges: Challenge[];
    capacity: number;
    variationPercent: number;
  }): { capacity: number; errorRate: number };
  getCapacityAndErrorRateHistory(params: {
    allAnswers: Answer[];
    challenges: Challenge[];
    capacity: number;
    variationPercent: number;
  }): { answerId: string; capacity: number; errorRate: number }[];
  getReward(params: { capacity: number; discriminant: number; difficulty: number }): number;
}

const availableRules = [
  FlashAssessmentAlgorithmOneQuestionPerTubeRule,
  FlashAssessmentAlgorithmNonAnsweredSkillsRule,
  FlashAssessmentAlgorithmPassageByAllCompetencesRule,
  FlashAssessmentAlgorithmChallengesBetweenCompetencesRule,
];

class FlashAssessmentAlgorithm {
  private readonly _configuration: FlashAssessmentAlgorithmConfiguration;
  flashAlgorithmImplementation: FlashAlgorithmImplementation;
  ruleEngine: FlashAssessmentAlgorithmRuleEngine;

  constructor({
    flashAlgorithmImplementation,
    configuration,
  }: {
    flashAlgorithmImplementation: FlashAlgorithmImplementation;
    configuration: FlashAssessmentAlgorithmConfiguration;
  }) {
    this._configuration = configuration;
    this.flashAlgorithmImplementation = flashAlgorithmImplementation;

    this.ruleEngine = new FlashAssessmentAlgorithmRuleEngine(availableRules, {
      limitToOneQuestionPerTube: configuration.limitToOneQuestionPerTube,
      challengesBetweenSameCompetence: configuration.challengesBetweenSameCompetence,
      enablePassageByAllCompetences: configuration.enablePassageByAllCompetences,
    });
  }

  getPossibleNextChallenges({
    assessmentAnswers,
    challenges,
    initialCapacity,
  }: {
    assessmentAnswers: Answer[];
    challenges: Challenge[];
    initialCapacity?: number;
  }): Challenge[] {
    const maximumAssessmentLength = this._configuration.maximumAssessmentLength;
    if (assessmentAnswers?.length > maximumAssessmentLength) {
      throw new RangeError('User answered more questions than allowed');
    }

    if (this.#hasAnsweredToAllChallenges({ assessmentAnswers, maximumAssessmentLength })) {
      return [];
    }

    const currentCapacity = initialCapacity ?? this._configuration.defaultCandidateCapacity;
    const { capacity } = this.getCapacityAndErrorRate({
      allAnswers: assessmentAnswers,
      challenges,
      initialCapacity: currentCapacity,
    });

    const challengesAfterRulesApplication = this.#applyChallengeSelectionRules(assessmentAnswers, challenges);

    if (challengesAfterRulesApplication?.length === 0) {
      throw new AssessmentLackOfChallengesError({
        numberOfAnswers: assessmentAnswers?.length,
        maximumAssessmentLength,
      });
    }

    return this.flashAlgorithmImplementation.getPossibleNextChallenges({
      availableChallenges: challengesAfterRulesApplication,
      capacity,
    });
  }

  #hasAnsweredToAllChallenges({
    assessmentAnswers,
    maximumAssessmentLength,
  }: {
    assessmentAnswers: Answer[];
    maximumAssessmentLength: number;
  }): boolean {
    return assessmentAnswers && assessmentAnswers.length === maximumAssessmentLength;
  }

  #applyChallengeSelectionRules(assessmentAnswers: Answer[], challenges: Challenge[]): Challenge[] {
    return this.ruleEngine.execute({
      assessmentAnswers,
      allChallenges: challenges,
    });
  }

  getCapacityAndErrorRate({
    allAnswers,
    challenges,
    initialCapacity,
  }: {
    allAnswers: Answer[];
    challenges: Challenge[];
    initialCapacity?: number;
  }): { capacity: number; errorRate: number } {
    const currentCapacity = initialCapacity ?? this._configuration.defaultCandidateCapacity;
    return this.flashAlgorithmImplementation.getCapacityAndErrorRate({
      allAnswers,
      challenges,
      capacity: currentCapacity,
      variationPercent: this._configuration.variationPercent,
    });
  }

  getCapacityAndErrorRateHistory({
    allAnswers,
    challenges,
    initialCapacity,
  }: {
    allAnswers: Answer[];
    challenges: Challenge[];
    initialCapacity?: number;
  }): { answerId: string; capacity: number; errorRate: number }[] {
    const currentCapacity = initialCapacity ?? this._configuration.defaultCandidateCapacity;
    return this.flashAlgorithmImplementation.getCapacityAndErrorRateHistory({
      allAnswers,
      challenges,
      capacity: currentCapacity,
      variationPercent: this._configuration.variationPercent,
    });
  }

  getReward({
    capacity,
    discriminant,
    difficulty,
  }: {
    capacity: number;
    discriminant: number;
    difficulty: number;
  }): number {
    return this.flashAlgorithmImplementation.getReward({ capacity, discriminant, difficulty });
  }

  getConfiguration(): FlashAssessmentAlgorithmConfiguration {
    return this._configuration;
  }
}

export { FlashAssessmentAlgorithm };
