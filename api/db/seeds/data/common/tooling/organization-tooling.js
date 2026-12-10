import { COUNTRY_FRANCE_CODE } from '../constants.js';
import { acceptPixAppTermsOfService } from './legal-documents.js';

/**
 * Fonction générique pour créer une organisation selon une configuration donnée.
 * Retourne l'ID de l'organisation.
 *
 * @typedef Feature
 * @type {object}
 * @property {number} id
 * @property {object} params
 *
 * @param {DatabaseBuilder} databaseBuilder
 * @param {number} organizationId
 * @param {string} type
 * @param {string} name
 * @param {string} logoUrl
 * @param {string} externalId
 * @param {string} provinceCode
 * @param {boolean} isManagingStudents
 * @param {Date} createdAt
 * @param {Date} updatedAt
 * @param {email} email
 * @param {string} documentationUrl
 * @param {number} createdBy
 * @param {boolean} showNPS
 * @param {string} formNPSUrl
 * @param {boolean} showSkills
 * @param {number} archivedBy
 * @param {Date} archivedAt
 * @param {string} identityProviderForCampaigns
 * @param {number} adminUserId
 * @param {Array<number>} adminIds
 * @param {Array<number>} memberIds
 * @param {Array<number>} tagIds
 * @param {Array<Feature>} features
 * @param {number} administrationTeamId
 * @param {number} countryCode
 * @param configOrganization {learnerCount: number }
 * @param {number} categoryId
 * @param {number} [structureId] existing structure to attach the organization to
 * @returns {Promise<{organizationId: number}>}
 */
export async function createOrganization({
  databaseBuilder,
  organizationId,
  type,
  name,
  logoUrl,
  externalId,
  provinceCode,
  isManagingStudents,
  createdAt,
  updatedAt,
  email,
  documentationUrl,
  createdBy,
  showNPS,
  formNPSUrl,
  showSkills,
  archivedBy,
  archivedAt,
  identityProviderForCampaigns,
  adminIds = [],
  memberIds = [],
  tagIds = [],
  features = [],
  configOrganization,
  parentOrganizationId,
  administrationTeamId,
  countryCode = COUNTRY_FRANCE_CODE,
  organizationLearnerTypeId,
  categoryId,
  structureId,
}) {
  organizationId = _buildOrganization({
    databaseBuilder,
    organizationId,
    type,
    name,
    logoUrl,
    externalId,
    provinceCode,
    isManagingStudents,
    createdAt,
    updatedAt,
    email,
    documentationUrl,
    createdBy,
    showNPS,
    formNPSUrl,
    showSkills,
    archivedBy,
    archivedAt,
    identityProviderForCampaigns,
    parentOrganizationId,
    administrationTeamId,
    countryCode,
    organizationLearnerTypeId,
    categoryId,
    structureId,
  }).id;

  _buildMemberships({
    databaseBuilder,
    organizationId,
    adminIds,
    memberIds,
  });

  _buildOrganizationTags({
    databaseBuilder,
    tagIds,
    organizationId,
  });

  _buildOrganizationFeatures({
    databaseBuilder,
    organizationId,
    features,
  });

  _buildOrganizationLearners({
    databaseBuilder,
    organizationId,
    isScoManagingStudents: type === 'SCO' && isManagingStudents,
    configOrganization,
  });

  await databaseBuilder.commit();
  return { organizationId };
}

function _buildOrganizationLearners({ databaseBuilder, organizationId, isScoManagingStudents, configOrganization }) {
  const divisions = ['1ere A', '2nde B', 'Terminale C'];
  if (configOrganization && configOrganization.learnerCount > 0) {
    for (let index = 0; index < configOrganization.learnerCount; index++) {
      const userId = databaseBuilder.factory.buildUser.withRawPassword({
        firstName: `first-name${index}`,
        lastName: `last-name${index}`,
        email: `learneremail${organizationId}_${index}@example.net`,
        hasSeenAssessmentInstructions: true,
        shouldChangePassword: false,
      }).id;
      if (!isScoManagingStudents) {
        acceptPixAppTermsOfService(databaseBuilder, userId);
      }
      databaseBuilder.factory.buildOrganizationLearner({
        firstName: `first-name${index}`,
        lastName: `last-name${index}`,
        sex: 'M',
        birthdate: '2000-01-01',
        birthCity: null,
        birthCityCode: '75115',
        birthCountryCode: '100',
        birthProvinceCode: null,
        division: divisions[index % divisions.length],
        isDisabled: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        organizationId,
        userId,
      });
    }
  }
}

function _buildOrganizationFeatures({ databaseBuilder, organizationId, features }) {
  features.forEach((feature) =>
    databaseBuilder.factory.buildOrganizationFeature({
      organizationId,
      featureId: feature.id,
      params: feature.params,
    }),
  );
}

function _buildOrganizationTags({ databaseBuilder, organizationId, tagIds }) {
  tagIds.forEach((tagId) =>
    databaseBuilder.factory.buildOrganizationTag({
      organizationId,
      tagId,
    }),
  );
}

function _buildMemberships({ databaseBuilder, organizationId, adminIds, memberIds }) {
  adminIds.forEach((adminId) =>
    databaseBuilder.factory.buildMembership({
      userId: adminId,
      organizationId,
      organizationRole: 'ADMIN',
    }),
  );

  memberIds.forEach((memberId) =>
    databaseBuilder.factory.buildMembership({
      userId: memberId,
      organizationId,
      organizationRole: 'MEMBER',
    }),
  );
}

function _buildOrganization({
  databaseBuilder,
  organizationId,
  type,
  name,
  logoUrl,
  externalId,
  provinceCode,
  isManagingStudents,
  createdAt,
  updatedAt,
  email,
  documentationUrl,
  createdBy,
  showNPS,
  formNPSUrl,
  showSkills,
  archivedBy,
  archivedAt,
  identityProviderForCampaigns,
  parentOrganizationId,
  administrationTeamId,
  countryCode,
  organizationLearnerTypeId,
  categoryId,
  structureId,
}) {
  return databaseBuilder.factory.buildOrganization({
    id: organizationId,
    type,
    name,
    logoUrl,
    externalId,
    provinceCode,
    isManagingStudents,
    createdAt,
    updatedAt,
    email,
    documentationUrl,
    createdBy,
    showNPS,
    formNPSUrl,
    showSkills,
    archivedBy,
    archivedAt,
    identityProviderForCampaigns,
    parentOrganizationId,
    administrationTeamId,
    countryCode,
    organizationLearnerTypeId,
    categoryId,
    structureId,
  });
}
