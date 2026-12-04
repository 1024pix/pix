import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import type { Answer } from '../../models/Answer.ts';
import type { Challenge } from '../../models/Challenge.ts';
import type { Skill } from '../../models/Skill.ts';

const DEFAULT_CAPACITY = 0;
const START_OF_SAMPLES = -9;
const STEP_OF_SAMPLES = 18 / 80;
const END_OF_SAMPLES = 9;
const samples = generateSampleArray(START_OF_SAMPLES, END_OF_SAMPLES, STEP_OF_SAMPLES);
const DEFAULT_PROBABILITY_TO_ANSWER = 1;
const DEFAULT_ERROR_RATE = 5;
const ERROR_RATE_CLASS_INTERVAL = 9 / 80;

const MAX_NUMBER_OF_RETURNED_CHALLENGES = 5;

function generateSampleArray(start: number, end: number, step: number): number[] {
  let i = start;
  const resultArray: number[] = [];
  while (i < end) {
    resultArray.push(i);
    i += step;
  }
  return resultArray;
}

export function getPossibleNextChallenges({
  availableChallenges,
  capacity = DEFAULT_CAPACITY,
}: {
  availableChallenges: Challenge[];
  capacity?: number;
}): Challenge[] {
  const challengesWithReward = availableChallenges.map((challenge) => {
    return {
      challenge,
      reward: getReward({
        capacity,
        discriminant: challenge.discriminant,
        difficulty: challenge.difficulty,
      }),
    };
  });

  return _findBestPossibleChallenges(challengesWithReward, capacity);
}

export function getCapacityAndErrorRate({
  allAnswers,
  challenges,
  capacity = DEFAULT_CAPACITY,
  variationPercent,
}: {
  allAnswers: Answer[];
  challenges: Challenge[];
  capacity?: number;
  variationPercent: number;
}): { capacity: number; errorRate: number } {
  if (challenges.length === 0 || allAnswers.length === 0) {
    return { capacity, errorRate: DEFAULT_ERROR_RATE };
  }

  const capacityHistory = getCapacityAndErrorRateHistory({
    allAnswers,
    challenges,
    capacity,
    variationPercent,
  });

  return capacityHistory.at(-1) as { capacity: number; errorRate: number };
}

export function getCapacityAndErrorRateHistory({
  allAnswers,
  challenges,
  capacity = DEFAULT_CAPACITY,
  variationPercent,
}: {
  allAnswers: Answer[];
  challenges: Challenge[];
  capacity?: number;
  variationPercent: number;
}): { answerId: string; capacity: number; errorRate: number }[] {
  let latestCapacity = capacity;

  let likelihood = samples.map(() => DEFAULT_PROBABILITY_TO_ANSWER);
  let normalizedPosteriori: number[];
  let answerIndex = 0;
  let answer: Answer;

  const capacityHistory: { answerId: string; capacity: number; errorRate: number }[] = [];

  while (answerIndex < allAnswers.length) {
    answer = allAnswers[answerIndex];

    ({ latestCapacity, likelihood, normalizedPosteriori } = _singleMeasure({
      challenges,
      answer,
      latestCapacity,
      likelihood,
      variationPercent,
    }));

    answerIndex++;

    capacityHistory.push({
      answerId: answer.id,
      capacity: latestCapacity,
      errorRate: _computeCorrectedErrorRate(latestCapacity, normalizedPosteriori),
    });
  }

  return capacityHistory;
}

function _singleMeasure({
  challenges,
  answer,
  latestCapacity,
  likelihood,
  variationPercent,
}: {
  challenges: Challenge[];
  answer: Answer;
  latestCapacity: number;
  likelihood: number[];
  variationPercent: number;
}): { latestCapacity: number; likelihood: number[]; normalizedPosteriori: number[] } {
  const answeredChallenge = _findChallengeForAnswer(challenges, answer);

  const normalizedPrior = _computeNormalizedPrior(latestCapacity);

  const updatedLikelihood = _computeLikelihood(answeredChallenge, answer, likelihood);

  const updatedNormalizedPosteriori = _computeNormalizedPosteriori(updatedLikelihood, normalizedPrior);

  const updatedCapacity = _computeCapacity(latestCapacity, variationPercent, updatedNormalizedPosteriori);
  return {
    latestCapacity: updatedCapacity,
    likelihood: updatedLikelihood,
    normalizedPosteriori: updatedNormalizedPosteriori,
  };
}

function _computeNormalizedPrior(gaussianMean: number): number[] {
  return _normalizeDistribution(
    samples.map((sample) =>
      _getGaussianValue({
        gaussianMean: gaussianMean,
        value: sample,
      }),
    ),
  );
}

function _computeLikelihood(answeredChallenge: Challenge, answer: Answer, previousLikelihood: number[]): number[] {
  return samples.map((sample, index) => {
    let probability = _getProbability(sample, answeredChallenge.discriminant, answeredChallenge.difficulty);
    probability = answer.isOk() ? probability : 1 - probability;
    return previousLikelihood[index] * probability;
  });
}

function _computeNormalizedPosteriori(likelihood: number[], normalizedGaussian: number[]): number[] {
  const posteriori = samples.map((_, index) => likelihood[index] * normalizedGaussian[index]);

  return _normalizeDistribution(posteriori);
}

function _computeCapacity(previousCapacity: number, variationPercent: number, normalizedPosteriori: number[]): number {
  const rawCapacities = samples.map((sample, index) => sample * normalizedPosteriori[index]);
  const rawNextCapacity = rawCapacities.reduce((accumulator, capacity) => accumulator + capacity, 0);

  return variationPercent
    ? _limitCapacityVariation(previousCapacity, rawNextCapacity, variationPercent)
    : rawNextCapacity;
}

function _computeCorrectedErrorRate(latestCapacity: number, normalizedPosteriori: number[]): number {
  const errorRates = samples.map((sample, index) => normalizedPosteriori[index] * (sample - latestCapacity) ** 2);
  const rawErrorRate = errorRates.reduce((accumulator, rate) => accumulator + rate, 0);

  // oxfmt-ignore
  return Math.sqrt(rawErrorRate - (ERROR_RATE_CLASS_INTERVAL ** 2) / 12.0);
}

export function getChallengesForNonAnsweredSkills({
  allAnswers,
  challenges,
}: {
  allAnswers: Answer[];
  challenges: Challenge[];
}): Challenge[] {
  const alreadyAnsweredSkillsIds = allAnswers
    .map((answer) => _findChallengeForAnswer(challenges, answer))
    .map((challenge) => challenge.skill.id);

  const challengesForNonAnsweredSkills = challenges.filter((challenge) =>
    isNonAnsweredSkill(alreadyAnsweredSkillsIds, challenge.skill),
  );

  return challengesForNonAnsweredSkills;
}

function isNonAnsweredSkill(alreadyAnsweredSkillsIds: string[], skill: Skill): boolean {
  return !alreadyAnsweredSkillsIds.includes(skill.id);
}

function _limitCapacityVariation(previousCapacity: number, nextCapacity: number, variationPercent: number): number {
  const hasSmallCapacity = -variationPercent < previousCapacity && previousCapacity < variationPercent;

  const gap = hasSmallCapacity ? variationPercent : Math.abs(previousCapacity * variationPercent);

  return nextCapacity > previousCapacity
    ? Math.min(nextCapacity, previousCapacity + gap)
    : Math.max(nextCapacity, previousCapacity - gap);
}

function _findBestPossibleChallenges(
  challengesWithReward: { challenge: Challenge; reward: number }[],
  _capacity?: number,
): Challenge[] {
  const orderedChallengesWithReward = challengesWithReward.toSorted((a, b) => {
    return a.reward > b.reward ? -1 : a.reward < b.reward ? 1 : 0;
  });

  const possibleChallengesWithReward = orderedChallengesWithReward.slice(0, MAX_NUMBER_OF_RETURNED_CHALLENGES);

  return possibleChallengesWithReward.map((challengeWithReward) => challengeWithReward.challenge);
}

function _findChallengeForAnswer(challenges: Challenge[], answer: Answer): Challenge {
  const challengeAssociatedToAnswer = challenges.find((challenge) => challenge.id === answer.challengeId);
  if (!challengeAssociatedToAnswer) {
    logger.warn({ answer }, 'Cannot find a challenge associated to answer.challengeId');
  }
  return challengeAssociatedToAnswer as Challenge;
}

export function getReward({
  capacity,
  discriminant,
  difficulty,
}: {
  capacity: number;
  discriminant: number;
  difficulty: number;
}): number {
  const probability = _getProbability(capacity, discriminant, difficulty);
  return probability * (1 - probability) * Math.pow(discriminant, 2);
}

function _getProbability(capacity: number, discriminant: number, difficulty: number): number {
  return 1 / (1 + Math.exp(discriminant * (difficulty - capacity)));
}

function _getGaussianValue({ gaussianMean, value }: { gaussianMean: number; value: number }): number {
  const variance = 1.5;
  return Math.exp(Math.pow(value - gaussianMean, 2) / (-2 * variance)) / (Math.sqrt(variance) * Math.sqrt(2 * Math.PI));
}

function _normalizeDistribution(data: number[]): number[] {
  const sum = data.reduce((s, d) => s + d, 0);
  return data.map((value) => value / sum);
}
