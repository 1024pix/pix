/**
 * @typedef {{ certificationCourseId: number, juryId?: number }} RescoringEvent
 * @typedef {import ('../../../../shared/domain/errors.js').AssessmentEndedError} AssessmentEndedError
 * @typedef {import ('../../../../shared/domain/errors.js').AssessmentLackOfChallengesError} AssessmentLackOfChallengesError
 * @typedef {import ('../../../../shared/domain/models/Challenge.js').Challenge} Challenge
 */
import { config } from '../../../../../config/config.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import {
  addCorrelationInfo,
  getRequestId,
  setInContext,
} from '../../../../shared/infrastructure/execution-context-manager.js';
import { redisMutex } from '../../../../shared/infrastructure/mutex/RedisMutex.js';
import { NextChallengeAlreadyComputingError } from '../../domain/errors.js';
import { usecases } from '../../domain/usecases/index.js';

const GET_NEXT_LOCK_DELAY = config.timeouts.server ? Math.max(config.timeouts.server - 5_000, 5_000) : 5_000;
/**
 * @function
 * @name rescoreV3Certification
 *
 * @param {object} params
 * @param {RescoringEvent} params.event
 *
 * @returns {Promise<void>}
 */
export async function rescoreV3Certification({ event }) {
  return usecases.scoreV3Certification({ certificationCourseId: event.certificationCourseId, event });
}

/**
 * @function
 * @name rescoreV3Certifications
 *
 * @param {object} params
 * @param {Array<RescoringEvent>} params.events - one event per certification to rescore
 *
 * @returns {Promise<void>}
 */
export async function rescoreV3Certifications({ events }) {
  await usecases.scoreV3Certifications({
    certifications: events.map((event) => ({ certificationCourseId: event.certificationCourseId, event })),
  });
}
/**
 * @function
 * @name rescoreV2Certification
 *
 * @param {object} params
 * @param {RescoringEvent} params.event
 *
 * @returns {Promise<void>}
 */
export async function rescoreV2Certification({ event }) {
  return usecases.rescoreV2Certification({ event });
}

/**
 * @function
 * @name selectNextCertificationChallenge
 *
 * @param {object} params
 * @param {number} params.assessmentId
 *
 * @returns {Promise<string>} next challenge id
 * @throws {AssessmentEndedError} test ended or no next challenge available
 * @throws {AssessmentLackOfChallengesError} no eligible challenges remaining before reaching maximum assessment length
 */
export async function selectNextCertificationChallenge({ assessmentId }) {
  const owner = getRequestId();
  const locked = await redisMutex.lock(assessmentId.toString(), owner, GET_NEXT_LOCK_DELAY);
  if (!locked) {
    throw new NextChallengeAlreadyComputingError();
  }
  try {
    return await usecases.getNextChallenge({ assessmentId });
  } finally {
    await redisMutex.release(assessmentId.toString(), owner);
  }
}

/**
 * @function
 * @name getAssessmentLiveAlerts
 *
 * @param {object} params
 * @param {number} params.assessmentId
 *
 * @returns {Promise<{challengeLiveAlerts: Array<object>, companionLiveAlerts: Array<object>}>}
 */
export async function getAssessmentLiveAlerts({ assessmentId }) {
  return usecases.getAssessmentLiveAlerts({ assessmentId });
}

/**
 * @function
 * @name evaluateAndSaveAnswer
 *
 * @param {object} params
 * @param {Answer} params.answer
 * @param {number} params.userId
 * @param {number} params.certificationCourseId
 * @param {boolean} params.forceOKAnswer
 *
 * @returns {Promise<Answer>} evaluated answer
 */
export async function evaluateAndSaveAnswer({ answer, userId, certificationCourseId, forceOKAnswer }) {
  return usecases.evaluateAndSaveAnswer({ answer, userId, certificationCourseId, forceOKAnswer });
}

/**
 * @function
 * @name endAssessmentByInvigilator
 *
 * @param {object} params
 * @param {number} params.certificationCourseId
 *
 * @returns {Promise<void>}
 */
export async function endAssessmentByInvigilator({ certificationCourseId }) {
  addCorrelationInfo('certificationId', certificationCourseId);
  await usecases.endAssessmentByInvigilator({ certificationCourseId });
}

/**
 * @function
 * @name completeCertificationAssessment
 *
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {string} params.locale
 *
 * @returns {Promise<void>}
 */
export async function completeCertificationAssessment({ certificationCourseId, locale }) {
  setInContext('team', JobTeam.CERTIFICATION);
  addCorrelationInfo('certificationId', certificationCourseId);
  return usecases.completeCertificationAssessment({ certificationCourseId, locale });
}
