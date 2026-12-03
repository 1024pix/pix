import { MAX_REACHABLE_LEVEL } from '../../../shared/constants.js';
import { Assessment } from '../../../shared/domain/models/Assessment.js';
import { Scorecard } from '../models/Scorecard.js';
import {
  ImproveCompetenceEvaluationForbiddenError,
  ImproveCompetenceEvaluationTooSoonError,
} from '../errors.js';

const improveCompetenceEvaluation = async function ({
  competenceEvaluationRepository,
  getCompetenceLevel,
  knowledgeElementRepository,
  assessmentRepository,
  userId,
  competenceId,
}) {
  let competenceEvaluation = await competenceEvaluationRepository.getByCompetenceIdAndUserId({
    competenceId,
    userId,
    forUpdate: true,
  });

  if (competenceEvaluation.assessment.isStarted() && competenceEvaluation.assessment.isImproving) {
    return { ...competenceEvaluation, assessmentId: competenceEvaluation.assessmentId };
  }

  const knowledgeElements = await knowledgeElementRepository.findUniqByUserIdAndCompetenceId({
    userId,
    competenceId,
  });
  const remainingDaysBeforeImproving = Scorecard.computeRemainingDaysBeforeImproving(knowledgeElements);
  if (remainingDaysBeforeImproving > 0) {
    throw new ImproveCompetenceEvaluationTooSoonError();
  }

  const competenceLevel = await getCompetenceLevel({ userId, competenceId });

  if (competenceLevel === MAX_REACHABLE_LEVEL) {
    throw new ImproveCompetenceEvaluationForbiddenError();
  }

  const assessment = Assessment.createImprovingForCompetenceEvaluation({ userId, competenceId });

  const { id: assessmentId } = await assessmentRepository.save({ assessment });

  competenceEvaluation = await competenceEvaluationRepository.updateAssessmentId({
    currentAssessmentId: competenceEvaluation.assessmentId,
    newAssessmentId: assessmentId,
  });

  return { ...competenceEvaluation, assessmentId };
};

export { improveCompetenceEvaluation };
