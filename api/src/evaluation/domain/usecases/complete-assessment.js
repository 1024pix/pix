import { scoreDiagJobRepository } from '../../infrastructure/repositories/jobs/score-diag-job-repository.js';
import { AlreadyRatedAssessmentError } from '../errors.js';
import { ScoreDiagJob } from '../events/ScoreDiag.js';

const completeAssessment = async function ({
  assessmentId,
  assessmentRepository,
  certificationEvaluationRepository,
  locale,
}) {
  const assessment = await assessmentRepository.getWithAnswers(assessmentId);
  if (assessment.isCertification()) {
    await certificationEvaluationRepository.completeCertificationAssessment({
      certificationCourseId: assessment.certificationCourseId,
      locale,
    });
    return await assessmentRepository.get(assessmentId);
  }

  if (assessment.isCompleted()) {
    throw new AlreadyRatedAssessmentError();
  }

  await assessmentRepository.completeByAssessmentId(assessmentId);

  if (assessment.isIRT()) {
    await scoreDiagJobRepository.performAsync(
      new ScoreDiagJob({
        assessment,
        locale,
      }),
    );
    return await assessmentRepository.get(assessmentId);
  }

  return assessment;
};

export { completeAssessment };
