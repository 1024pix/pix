import _ from 'lodash';

import { databaseBuffer } from '../database-buffer.ts';
import { buildCertificationCenter } from './build-certification-center.js';
import { buildUser } from './build-user.js';

/**
 * @typedef {object} SessionRow
 * @property {number} id
 * @property {string} accessCode
 * @property {string} address
 * @property {string} certificationCenter
 * @property {number | null} certificationCenterId
 * @property {string} date
 * @property {string} description
 * @property {string} examiner
 * @property {string} room
 * @property {string} time
 * @property {string | null} examinerGlobalComment
 * @property {boolean} hasIncident
 * @property {boolean} hasJoiningIssue
 * @property {Date} createdAt
 * @property {Date | null} finalizedAt
 * @property {Date | null} resultsSentToPrescriberAt
 * @property {Date | null} publishedAt
 * @property {number | null | undefined} assignedCertificationOfficerId
 * @property {string | null} juryComment
 * @property {number | null} juryCommentAuthorId
 * @property {Date | null} juryCommentedAt
 * @property {string} invigilatorPassword
 * @property {number} version
 * @property {number | null} createdBy
 */

/**
 * Builds a session and pushes it into the database buffer.
 * If `certificationCenterId` is not provided, a certification center is built as well, and its name
 * overrides `certificationCenter`.
 *
 * @param {undefined | object} params
 * @param {undefined | number} params.id
 * @param {undefined | string} params.accessCode
 * @param {undefined | string} params.address
 * @param {undefined | string} params.certificationCenter
 * @param {undefined | number | null} params.certificationCenterId
 * @param {undefined | string} params.date
 * @param {undefined | string} params.description
 * @param {undefined | string} params.examiner
 * @param {undefined | string} params.room
 * @param {undefined | string} params.time
 * @param {undefined | string | null} params.examinerGlobalComment
 * @param {undefined | boolean} params.hasIncident
 * @param {undefined | boolean} params.hasJoiningIssue
 * @param {undefined | Date} params.createdAt
 * @param {undefined | Date | null} params.finalizedAt
 * @param {undefined | Date | null} params.resultsSentToPrescriberAt
 * @param {undefined | Date | null} params.publishedAt
 * @param {undefined | number | null} params.assignedCertificationOfficerId
 * @param {undefined | string | null} params.juryComment
 * @param {undefined | number | null} params.juryCommentAuthorId
 * @param {undefined | Date | null} params.juryCommentedAt
 * @param {undefined | string} params.invigilatorPassword
 * @param {undefined | number} params.version
 * @param {undefined | number | null} params.createdBy
 * @returns {SessionRow}
 */
export function buildSession({
  id = databaseBuffer.getNextId(),
  accessCode = 'FMKP39',
  address = '3 rue des églantines',
  certificationCenter = 'Centre de certif Pix',
  certificationCenterId,
  date = '2020-01-15',
  description = 'La session se déroule dans le jardin',
  examiner = 'Ginette',
  room = 'B315',
  time = '15:30:00',
  examinerGlobalComment = '',
  hasIncident = false,
  hasJoiningIssue = false,
  createdAt = new Date('2020-01-01'),
  finalizedAt = null,
  resultsSentToPrescriberAt = null,
  publishedAt = null,
  assignedCertificationOfficerId,
  juryComment = null,
  juryCommentAuthorId = null,
  juryCommentedAt = null,
  invigilatorPassword = 'PIX123',
  version = 2,
  createdBy = null,
} = {}) {
  if (_.isUndefined(certificationCenterId)) {
    const builtCertificationCenter = buildCertificationCenter();
    certificationCenter = builtCertificationCenter.name;
    certificationCenterId = builtCertificationCenter.id;
  }
  if (_.isUndefined(createdBy)) {
    createdBy = buildUser();
  }
  const values = {
    id,
    accessCode,
    address,
    certificationCenter,
    certificationCenterId,
    date,
    description,
    examiner,
    room,
    time,
    examinerGlobalComment,
    hasIncident,
    hasJoiningIssue,
    createdAt,
    finalizedAt,
    resultsSentToPrescriberAt,
    publishedAt,
    assignedCertificationOfficerId,
    juryComment,
    juryCommentAuthorId,
    juryCommentedAt,
    invigilatorPassword,
    version,
    createdBy,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'sessions',
    values,
  });
}
