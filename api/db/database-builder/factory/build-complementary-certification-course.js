import { databaseBuffer } from '../database-buffer.ts';
import { buildComplementaryCertification } from './build-complementary-certification.js';
import { buildComplementaryCertificationBadge } from './build-complementary-certification-badge.js';

/**
 * @typedef {object} ComplementaryCertificationCourseRow
 * @property {number} id
 * @property {number} complementaryCertificationId
 * @property {number | undefined} certificationCourseId
 * @property {Date} createdAt
 * @property {number} complementaryCertificationBadgeId
 */

/**
 * @param {undefined | object} params
 * @param {undefined | number} params.id
 * @param {undefined | number} params.complementaryCertificationId
 * @param {undefined | number} params.certificationCourseId
 * @param {undefined | Date} params.createdAt
 * @param {undefined | number} params.complementaryCertificationBadgeId
 * @param {undefined | string} params.complementaryCertificationKey
 * @returns {ComplementaryCertificationCourseRow}
 */
export function buildComplementaryCertificationCourse({
  id = databaseBuffer.getNextId(),
  complementaryCertificationId,
  certificationCourseId,
  createdAt = new Date('2020-01-01'),
  complementaryCertificationBadgeId,
  complementaryCertificationKey,
} = {}) {
  complementaryCertificationId = complementaryCertificationId
    ? complementaryCertificationId
    : buildComplementaryCertification({ complementaryCertificationKey }).id;
  complementaryCertificationBadgeId = complementaryCertificationBadgeId
    ? complementaryCertificationBadgeId
    : buildComplementaryCertificationBadge({ complementaryCertificationId, badgeId: null }).id;
  const values = {
    id,
    complementaryCertificationId,
    certificationCourseId,
    createdAt,
    complementaryCertificationBadgeId,
  };

  return databaseBuffer.pushInsertable({
    tableName: 'complementary-certification-courses',
    values,
  });
}
