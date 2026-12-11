import { databaseBuffer } from '../database-buffer.ts';
import {
  attachCertificationCenterToOrganizationStructure,
  buildFactStructure,
  findFactStructureByCertificationCenterId,
} from './build-fact-structure.js';
import { buildStructure } from './build-structure.js';

/**
 * @param {undefined | object} params
 * @param {undefined | number} params.id
 * @param {undefined | string} params.name
 * @param {undefined | string} params.type
 * @param {undefined | string} params.externalId
 * @param {undefined | Date} params.createdAt
 * @param {undefined | number | null} params.createdBy
 * @param {undefined | Date} params.updatedAt
 * @param {undefined | boolean} params.isScoBlockedAccessWhitelist
 * @param {undefined | Date | null} params.archivedAt
 * @param {undefined | number | null} params.archivedBy
 * @param {undefined | number | null} params.structureId
 * @param {undefined | number} params.categoryId
 * @param {undefined | number | null} params.organizationId
 * @param {undefined | boolean} params.withoutStructure
 */
const buildCertificationCenter = function ({
  id = databaseBuffer.getNextId(),
  name = 'some name',
  type = 'SUP',
  externalId = 'EX123',
  createdAt = new Date('2020-01-01'),
  createdBy = null,
  updatedAt,
  isScoBlockedAccessWhitelist = false,
  archivedAt = null,
  archivedBy = null,
  structureId = null,
  categoryId,
  organizationId = null,
  withoutStructure = false,
} = {}) {
  const values = {
    id,
    name,
    type,
    externalId,
    createdAt,
    createdBy,
    updatedAt,
    isScoBlockedAccessWhitelist,
    archivedAt,
    archivedBy,
  };
  const certificationCenter = databaseBuffer.pushInsertable({
    tableName: 'certification-centers',
    values,
  });

  if (organizationId) {
    attachCertificationCenterToOrganizationStructure({ organizationId, certificationCenterId: id });
  } else if (!withoutStructure) {
    buildFactStructure({ structureId: structureId ?? buildStructure({ categoryId }).id, certificationCenterId: id });
  }

  return certificationCenter;
};

/**
 * @param {object} options
 * @param {object} [options.certificationCenterData] - Any parameter accepted by buildCertificationCenter
 * @param {number} [options.organizationId] - optional organization id to link to the certification center
 * @param {number} [options.categoryId] - optional categoryId for structure
 * @returns {{ certificationCenter: object, structure: object }}
 */
const buildCertificationCenterWithStructure = function ({ certificationCenterData, organizationId, categoryId } = {}) {
  if (organizationId) {
    const certificationCenter = buildCertificationCenter({ ...certificationCenterData, organizationId });
    const { structure_id: structureId } = findFactStructureByCertificationCenterId(certificationCenter.id);
    return { certificationCenter, structure: { id: structureId } };
  }

  const structure = buildStructure({ categoryId });
  const certificationCenter = buildCertificationCenter({ ...certificationCenterData, structureId: structure.id });
  return { certificationCenter, structure };
};

export { buildCertificationCenter, buildCertificationCenterWithStructure };
