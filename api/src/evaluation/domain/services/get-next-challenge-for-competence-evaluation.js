import { AssessmentEndedError } from '../../../shared/domain/errors.js';

export async function getNextChallengeForCompetenceEvaluation({
  assessment,
  locales,
  pickChallengeService,
  smartRandomService,
  algorithmDataFetcherService,
  answerRepository,
  smartRandomChallengeRepository,
  knowledgeElementRepository,
  skillRepository,
  improvementService,
}) {
  const inputValues = await algorithmDataFetcherService.fetchForCompetenceEvaluations({
    assessment,
    locales,
    answerRepository,
    smartRandomChallengeRepository,
    knowledgeElementRepository,
    skillRepository,
    improvementService,
  });

  const { possibleSkillsForNextChallenge, hasAssessmentEnded } = smartRandomService.getPossibleSkillsForNextChallenge({
    ...inputValues,
    locales,
  });

  if (hasAssessmentEnded) {
    throw new AssessmentEndedError();
  }

  const smartRandomChallenge = pickChallengeService.pickChallenge({
    skills: possibleSkillsForNextChallenge,
    randomSeed: assessment.id,
    locales,
  });
  return smartRandomChallenge.id;
}
