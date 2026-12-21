import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import * as answerRepository from '../../../../shared/infrastructure/repositories/answer-repository.js';
import { AssessmentSheet, STATES } from '../../domain/models/AssessmentSheet.js';

export async function findByCertificationCourseId(certificationCourseId) {
  const [assessmentSheet] = await findByCertificationCourseIds([certificationCourseId]);
  return assessmentSheet ?? null;
}

/**
 * @param {number[]} certificationCourseIds
 * @returns {Promise<AssessmentSheet[]>} the assessment sheets found, in no particular order
 */
export async function findByCertificationCourseIds(certificationCourseIds) {
  const rows = await baseQuery().whereIn('certification-courses.id', certificationCourseIds);
  const answersByAssessmentId = await answerRepository.findByAssessmentIds(
    rows.map(({ assessmentId }) => assessmentId),
  );

  return rows.map(
    (data) =>
      new AssessmentSheet({
        ...data,
        answers: answersByAssessmentId.get(data.assessmentId) ?? [],
      }),
  );
}

/**
 * @param {number} assessmentId
 * @returns {Promise<AssessmentSheet|null>} the assessment sheet, or null when no assessment matches
 */
export async function getByAssessmentId(assessmentId) {
  const data = await baseQuery().where('assessments.id', '=', assessmentId).first();

  if (!data) {
    return null;
  }

  const unsortedAnswers = await answerRepository.findByAssessment(data.assessmentId);
  const answers = unsortedAnswers.toSorted((a, b) => a.createdAt - b.createdAt);

  return new AssessmentSheet({
    ...data,
    answers,
  });
}

export async function update(assessmentSheet) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('assessments')
    .update({
      updatedAt: assessmentSheet.assessmentUpdatedAt,
      state: assessmentSheet.state,
    })
    .where({ id: assessmentSheet.assessmentId });
  await knexConn('certification-courses')
    .update({
      updatedAt: assessmentSheet.certificationCourseUpdatedAt,
      lastAnswerAt: assessmentSheet.lastAnswerAt,
    })
    .where({ id: assessmentSheet.certificationCourseId });
}

/**
 * Writes the state only if the assessment is still started in database,
 * so that a concurrent end of test is not overwritten.
 * @param {AssessmentSheet} assessmentSheet
 */
export async function updateStateIfStarted(assessmentSheet) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('assessments')
    .update({ state: assessmentSheet.state, updatedAt: knexConn.fn.now() })
    .where({ id: assessmentSheet.assessmentId, state: STATES.STARTED });
}

function baseQuery() {
  const knexConn = DomainTransaction.getConnection();
  return knexConn
    .select({
      certificationCourseId: 'certification-courses.id',
      sessionId: 'certification-courses.sessionId',
      userId: 'certification-courses.userId',
      assessmentId: 'assessments.id',
      startedAt: 'certification-courses.createdAt',
      lastChallengeId: 'assessments.lastChallengeId',
      lastQuestionDate: 'assessments.lastQuestionDate',
      lastQuestionState: 'assessments.lastQuestionState',
      lastAnswerAt: 'certification-courses.lastAnswerAt',
      abortReason: 'certification-courses.abortReason',
      isRejectedForFraud: 'certification-courses.isRejectedForFraud',
      state: 'assessments.state',
      assessmentUpdatedAt: 'assessments.updatedAt',
      certificationCourseUpdatedAt: 'certification-courses.updatedAt',
      versionId: 'certification-courses.versionId',
      certificationFramework: 'certification-courses.framework',
      lang: 'certification-courses.lang',
      accessibilityAdjustmentNeeded: 'certification-candidates.accessibilityAdjustmentNeeded',
    })
    .from('certification-courses')
    .join('assessments', 'assessments.certificationCourseId', 'certification-courses.id')
    .join('certification-candidates', 'certification-candidates.id', 'certification-courses.candidateId');
}
