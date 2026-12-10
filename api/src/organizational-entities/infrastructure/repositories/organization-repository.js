import { DomainTransaction } from '../../../shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../shared/domain/errors.js';
import { Organization } from '../../domain/models/Organization.js';
import { Tag } from '../../domain/models/Tag.js';

/**
 * Gets an organization by its id, along with its tags.
 *
 * @param {number} id - Organization id
 * @returns {Promise<Organization>}
 * @throws {NotFoundError} When no organization matches the given id
 */
export const get = async function (id) {
  const knexConn = DomainTransaction.getConnection();

  const organizationDB = await knexConn('organizations').where({ id }).first();
  if (!organizationDB) {
    throw new NotFoundError(`Not found organization for ID ${id}`);
  }

  const tagsDB = await knexConn('tags')
    .select(['tags.id', 'tags.name'])
    .join('organization-tags', 'organization-tags.tagId', 'tags.id')
    .where('organization-tags.organizationId', id);

  const tags = tagsDB.map((tagDB) => new Tag(tagDB));
  return _toDomain({ ...organizationDB, tags });
};

/**
 * Finds the active (non-archived) organizations matching the given external ids.
 * The match on external id is case-insensitive. Tags are not loaded.
 *
 * @param {Array<string>} externalIds - External ids of the organizations to find
 * @returns {Promise<Array<Organization>>} The matching organizations (empty if none match)
 */
export const findActiveOrganizationsByExternalIds = async function (externalIds) {
  const knexConn = DomainTransaction.getConnection();

  const organizationsDB = await knexConn('organizations')
    .where({ archivedAt: null })
    .whereRaw('LOWER("externalId") = ANY(?)', [externalIds.map((id) => id.toLowerCase())]);

  return organizationsDB.map((model) => _toDomain(model));
};

/**
 * Maps a raw `organizations` row to an Organization domain model.
 * `targetProfileShares` and `tags` default to empty arrays when absent from the row.
 *
 * @param {Object} rawOrganization - Row from the `organizations` table, optionally enriched with `tags` and `targetProfileShares`
 * @returns {Organization}
 */
function _toDomain(rawOrganization) {
  const organization = new Organization({
    id: rawOrganization.id,
    name: rawOrganization.name,
    type: rawOrganization.type,
    logoUrl: rawOrganization.logoUrl,
    externalId: rawOrganization.externalId,
    provinceCode: rawOrganization.provinceCode,
    isManagingStudents: Boolean(rawOrganization.isManagingStudents),
    identityProviderForCampaigns: rawOrganization.identityProviderForCampaigns,
    email: rawOrganization.email,
    documentationUrl: rawOrganization.documentationUrl,
    createdBy: rawOrganization.createdBy,
    showNPS: rawOrganization.showNPS,
    formNPSUrl: rawOrganization.formNPSUrl,
    showSkills: rawOrganization.showSkills,
    archivedAt: rawOrganization.archivedAt,
  });

  organization.targetProfileShares = rawOrganization.targetProfileShares || [];
  organization.tags = rawOrganization.tags || [];

  return organization;
}
