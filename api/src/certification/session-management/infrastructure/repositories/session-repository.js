import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { batchUpdate } from '../../../../shared/infrastructure/utils/knex-utils.js';
import { CertificationCourse } from '../../domain/models/CertificationCourse.ts';
import { Session } from '../../domain/models/Session.ts';

export async function get({ id }) {
  const knexConn = DomainTransaction.getConnection();

  const sessionData = await knexConn
    .select({
      id: 'sessions.id',
      finalizedAt: 'sessions.finalizedAt',
      examinerGlobalComment: 'sessions.examinerGlobalComment',
      hasIncident: 'sessions.hasIncident',
      hasJoiningIssue: 'sessions.hasJoiningIssue',
      certificationCenterName: 'sessions.certificationCenter',
      date: 'sessions.date',
      time: 'sessions.time',
      certificationCourseId: 'certification-courses.id',
      certificationCourseSessionId: 'certification-courses.sessionId',
      certificationCourseVersion: 'certification-courses.version',
      certificationCourseAbortReason: 'certification-courses.abortReason',
      certificationCourseIsRejectedForFraud: 'certification-courses.isRejectedForFraud',
      certificationCourseAssessmentId: 'assessments.id',
      certificationCourseAssessmentState: 'assessments.state',
    })
    .from('sessions')
    .leftJoin('certification-courses', 'certification-courses.sessionId', 'sessions.id')
    .leftJoin('assessments', 'assessments.certificationCourseId', 'certification-courses.id')
    .where('sessions.id', id)
    .orderBy('certification-courses.id');

  if (sessionData.length === 0) {
    return null;
  }

  const certificationCourses = [];
  for (const certificationCourseData of sessionData) {
    if (certificationCourseData.certificationCourseId) {
      const certificationCourse = new CertificationCourse({
        id: certificationCourseData.certificationCourseId,
        sessionId: certificationCourseData.certificationCourseSessionId,
        version: certificationCourseData.certificationCourseVersion,
        abortReason: certificationCourseData.certificationCourseAbortReason,
        isRejectedForFraud: certificationCourseData.certificationCourseIsRejectedForFraud,
        assessmentId: certificationCourseData.certificationCourseAssessmentId,
        assessmentState: certificationCourseData.certificationCourseAssessmentState,
      });
      certificationCourses.push(certificationCourse);
    }
  }

  return new Session({
    ...sessionData[0],
    certificationCourses,
  });
}

export async function save({ session }) {
  const knexConn = DomainTransaction.getConnection();

  const sessionDataToUpdate = {
    examinerGlobalComment: session.examinerGlobalComment,
    hasIncident: session.hasIncident,
    hasJoiningIssue: session.hasJoiningIssue,
    finalizedAt: session.finalizedAt,
  };
  await knexConn('sessions').update(sessionDataToUpdate).where({ id: session.id });

  const certificationCoursesDataToUpdate = session.certificationCourses.map((certificationCourse) => ({
    id: certificationCourse.id,
    abortReason: certificationCourse.abortReason,
  }));
  // batchUpdate sets "updatedAt" = now() since it is not part of the rows
  await batchUpdate({
    tableName: 'certification-courses',
    primaryKeyName: 'id',
    rows: certificationCoursesDataToUpdate,
  });

  const assessmentsDataToUpdate = session.certificationCourses.map((certificationCourse) => ({
    id: certificationCourse.assessmentId,
    state: certificationCourse.assessmentState,
  }));
  await batchUpdate({
    tableName: 'assessments',
    primaryKeyName: 'id',
    rows: assessmentsDataToUpdate,
  });
}

/**
 * @param {object} params
 * @param {number} params.userId
 * @param {number} params.certificationCenterId
 * @param {string} params.address
 * @param {string} params.room
 * @param {string} params.date
 * @param {string} params.time
 * @param {string} params.examiner
 * @param {string | null} [params.description]
 * @param {string} params.accessCode
 * @param {string} params.invigilatorPassword
 * @param {number} params.version
 * @returns {Promise<number>}
 */
export async function create({
  userId,
  certificationCenterId,
  address,
  room,
  date,
  time,
  examiner,
  description,
  accessCode,
  invigilatorPassword,
  version,
}) {
  const knexConn = DomainTransaction.getConnection();
  const [{ id }] = await knexConn('sessions')
    .insert({
      createdBy: userId,
      certificationCenterId,
      certificationCenter: knexConn('certification-centers').select('name').where({ id: certificationCenterId }),
      address,
      room,
      date,
      time,
      examiner,
      description,
      accessCode,
      invigilatorPassword,
      version,
    })
    .returning('id');
  return id;
}

export async function saveCertification({ certificationCourse }) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('certification-courses')
    .update({
      abortReason: certificationCourse.abortReason,
      isRejectedForFraud: certificationCourse.isRejectedForFraud,
      updatedAt: knexConn.fn.now(),
    })
    .where({ id: certificationCourse.id });

  await knexConn('assessments')
    .update({
      state: certificationCourse.assessmentState,
      updatedAt: knexConn.fn.now(),
    })
    .where({ id: certificationCourse.assessmentId });
}
