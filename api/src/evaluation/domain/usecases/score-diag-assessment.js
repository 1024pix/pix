import { FlashAssessmentAlgorithm } from '../../../certification/evaluation/domain/models/FlashAssessmentAlgorithm.js';
import { ScoringV3Algorithm } from '../../../certification/evaluation/domain/models/ScoringV3Algorithm.js';
import { AssessmentResult } from '../../../shared/domain/models/AssessmentResult.js';

export async function scoreDiagAssessment({
  assessmentId,
  locale,
  flashAlgorithmService,
  versionRepository,
  calibratedChallengeRepository,
  assessmentResultRepository,
  answerRepository,
  assessmentRepository,
}) {
  const assessment = await assessmentRepository.get(assessmentId);
  const version = await versionRepository.getByCampaignId(assessment.campaign.id);

  const algorithm = new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation: flashAlgorithmService,
    configuration: version.challengesConfiguration,
  });

  const calibratedChallenges = await calibratedChallengeRepository.findActiveFlashCompatible({
    locale,
    version,
  });
  const allAnswers = await answerRepository.findByAssessment(assessment.id);
  const askedChallengeIds = allAnswers.map((answer) => answer.challengeId);

  const askedChallenges = calibratedChallenges.filter(({ id }) => askedChallengeIds.includes(id));

  const scoringV3Algorithm = new ScoringV3Algorithm({
    algorithm,
    allAnswers,
    askedChallenges,
  });
  const capacity = scoringV3Algorithm.computeCapacity({ shouldDowngradeCapacity: false });

  const assessmentResult = new AssessmentResult({
    commentForCandidate: 'diag',
    commentByJury: 'diag',
    commentForOrganization: 'diag',
    pixScore: null,
    reproducibilityRate: null,
    status: AssessmentResult.status.VALIDATED,
    assessmentId: assessment.id,
    juryId: null,
    capacity,
    reachedMeshIndex: null,
    versionId: version.id,
  });

  await assessmentResultRepository.save({ assessmentResult });
}
