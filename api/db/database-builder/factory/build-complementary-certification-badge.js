import { databaseBuffer } from '../database-buffer.ts';
import { buildBadge } from './build-badge.js';
import { buildComplementaryCertification } from './build-complementary-certification.js';

/**
 * @typedef {object} ComplementaryCertificationBadgeRow
 * @property {number} id
 * @property {number} level
 * @property {number} complementaryCertificationId
 * @property {number | null} badgeId
 * @property {Date} createdAt
 * @property {string} imageUrl
 * @property {string} label
 * @property {string | undefined} certificateMessage
 * @property {string | undefined} temporaryCertificateMessage
 * @property {string} stickerUrl
 * @property {Date | null} detachedAt
 * @property {number | undefined} createdBy
 * @property {number} minimumEarnedPix
 */

/**
 * @param {undefined | object} params
 * @param {undefined | number} params.id
 * @param {undefined | number} params.level
 * @param {undefined | number} params.complementaryCertificationId
 * @param {undefined | number | null} params.badgeId
 * @param {undefined | Date} params.createdAt
 * @param {undefined | string} params.imageUrl
 * @param {undefined | string} params.label
 * @param {undefined | string} params.certificateMessage
 * @param {undefined | string} params.temporaryCertificateMessage
 * @param {undefined | string} params.stickerUrl
 * @param {undefined | Date | null} params.detachedAt
 * @param {undefined | number} params.createdBy
 * @param {undefined | number} params.minimumEarnedPix
 * @returns {ComplementaryCertificationBadgeRow}
 */
const buildComplementaryCertificationBadge = function ({
  id = databaseBuffer.getNextId(),
  level = 1,
  complementaryCertificationId,
  badgeId,
  createdAt = new Date('2020-01-01'),
  imageUrl = 'http://badge-image-url.fr',
  label = 'Label par defaut',
  certificateMessage,
  temporaryCertificateMessage,
  stickerUrl = 'http://stiker-url.fr',
  detachedAt = null,
  createdBy,
  minimumEarnedPix = 0,
} = {}) {
  complementaryCertificationId = complementaryCertificationId ?? buildComplementaryCertification().id;
  badgeId = badgeId ?? buildBadge().id;

  const values = {
    id,
    level,
    complementaryCertificationId,
    badgeId,
    createdAt,
    imageUrl,
    label,
    certificateMessage,
    temporaryCertificateMessage,
    stickerUrl,
    detachedAt,
    createdBy,
    minimumEarnedPix,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'complementary-certification-badges',
    values,
  });
};

export { buildComplementaryCertificationBadge };
