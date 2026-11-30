import Debug from 'debug';

import { AssessmentEndedError } from '../../../shared/domain/errors.js';

const debugChallengeLocales = Debug('pix:challenge:locales');

export async function getNextChallengeForCampaignAssessment({
  assessment,
  locales,
  smartRandomChallengeRepository,
  answerRepository,
  pickChallengeService,
  algorithmDataFetcherService,
  smartRandomService,
  campaignRepository,
  knowledgeElementRepository,
  knowledgeElementForParticipationService,
  campaignParticipationRepository,
  improvementService,
}) {
  const { allAnswers, lastAnswer, targetSkills, challenges, knowledgeElements } =
    await algorithmDataFetcherService.fetchForCampaigns({
      assessment,
      locales,
      answerRepository,
      campaignRepository,
      smartRandomChallengeRepository,
      knowledgeElementRepository,
      campaignParticipationRepository,
      knowledgeElementForParticipationService,
      improvementService,
    });

  debugChallengeLocales(
    'wanted locales %O, proposed challenges with locales: %O',
    locales,
    (challenges || []).map((challenge) => {
      return {
        challengeId: challenge.id,
        challengeLocales: challenge.locales,
      };
    }),
  );

  const algoResult = smartRandomService.getPossibleSkillsForNextChallenge({
    knowledgeElements,
    challenges,
    targetSkills,
    lastAnswer,
    allAnswers,
    locales,
  });

  if (algoResult.hasAssessmentEnded) {
    throw new AssessmentEndedError();
  }

  const smartRandomChallenge = pickChallengeService.pickChallenge({
    skills: algoResult.possibleSkillsForNextChallenge,
    randomSeed: assessment.id,
    locales,
  });
  return smartRandomChallenge.id;
}
