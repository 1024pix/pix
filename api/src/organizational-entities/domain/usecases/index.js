import * as campaignStatsApi from '../../../prescription/campaign/application/api/campaign-stats-api.js';
import * as campaignsApi from '../../../prescription/campaign/application/api/campaigns-api.js';
import * as learnersApi from '../../../prescription/learner-management/application/api/learners-api.js';
import * as schoolRepository from '../../../school/infrastructure/repositories/school-repository.js';
import * as accessCodeGenerator from '../../../shared/domain/services/access-code-generator.js';
import { adminMemberRepository } from '../../../shared/infrastructure/repositories/admin-member.repository.js';
import * as countryRepository from '../../../shared/infrastructure/repositories/country-repository.js';
import * as featureRepository from '../../../shared/infrastructure/repositories/feature-repository.js';
import { injectDependencies } from '../../../shared/infrastructure/utils/dependency-injection.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as creditsConsumptionRepository from '../../infrastructure/credits/repositories/credits-consumption-repository.js';
import * as creditsLotRepository from '../../infrastructure/credits/repositories/credits-lot-repository.js';
import * as administrationTeamRepository from '../../infrastructure/repositories/administration-team-repository.js';
import * as centerRepository from '../../infrastructure/repositories/center-repository.js';
import * as certificationCenterRepository from '../../infrastructure/repositories/certification-center.repository.js';
import { certificationCenterApiRepository } from '../../infrastructure/repositories/certification-center-api.repository.js';
import * as certificationCenterForAdminRepository from '../../infrastructure/repositories/certification-center-for-admin.repository.js';
import * as complementaryCertificationHabilitationRepository from '../../infrastructure/repositories/complementary-certification-habilitation.repository.js';
import * as dataProtectionOfficerRepository from '../../infrastructure/repositories/data-protection-officer.repository.js';
import * as networkRepository from '../../infrastructure/repositories/network.repository.js';
import * as organizationFeatureRepository from '../../infrastructure/repositories/organization-feature-repository.js';
import { organizationForAdminRepository } from '../../infrastructure/repositories/organization-for-admin.repository.js';
import * as organizationLearnerRepository from '../../infrastructure/repositories/organization-learner.repository.js';
import * as organizationLearnerTypeRepository from '../../infrastructure/repositories/organization-learner-type-repository.js';
import * as organizationPlacesLotRepository from '../../infrastructure/repositories/organization-places-lot.repository.js';
import * as organizationRepository from '../../infrastructure/repositories/organization-repository.js';
import * as organizationTagRepository from '../../infrastructure/repositories/organization-tag.repository.js';
import * as structureRepository from '../../infrastructure/repositories/structure.repository.js';
import * as structureCategoryRepository from '../../infrastructure/repositories/structure-category-repository.js';
import { tagRepository } from '../../infrastructure/repositories/tag.repository.js';
import * as targetProfileShareRepository from '../../infrastructure/repositories/target-profile-share-repository.js';
import * as organizationVerificationService from '../services/organization-verification.service.js';
import * as organizationCreationValidator from '../validators/organization-creation-validator.js';
import * as organizationValidator from '../validators/organization-with-tags-and-target-profiles.js';

/**
 * @typedef {import ('../../../prescription/campaign/application/api/campaigns-api.js')} campaignsApi
 * @typedef {import ('../../../prescription/campaign/application/api/campaign-stats-api.js')} campaignStatsApi
 * @typedef {import ('../../../prescription/learner-management/application/api/learners-api.js')} learnersApi
 * @typedef {import ('../../../shared/infrastructure/repositories/admin-member.repository.js')} AdminMemberRepository
 * @typedef {import ('../../infrastructure/repositories/certification-center-api.repository.js')} certificationCenterApiRepository
 * @typedef {import ('../../infrastructure/repositories/certification-center.repository.js')} CertificationCenterRepository
 * @typedef {import ('../../infrastructure/repositories/center-repository.js')} CenterRepository
 * @typedef {import ('../../infrastructure/repositories/certification-center-for-admin-repository.js')} CertificationCenterForAdminRepository
 * @typedef {import ('../../infrastructure/repositories/complementary-certification-habilitation-repository.js')} ComplementaryCertificationHabilitationRepository
 * @typedef {import ('../../infrastructure/repositories/data-protection-officer-repository.js')} DataProtectionOfficerRepository
 * @typedef {import ('../../infrastructure/repositories/organization-feature-repository.js')} OrganizationFeatureRepository
 * @typedef {import ('../../infrastructure/repositories/organization-places-lot.repository.js')} OrganizationPlacesLotRepository
 * @typedef {import ('../../infrastructure/repositories/organization-learner.repository.js')} OrganizationLearnerRepository
 * @typedef {import ('../../infrastructure/repositories/organization-learner-type-repository.js')} OrganizationLearnerTypeRepository
 * @typedef {import ('../../infrastructure/repositories/organization-for-admin.repository.js')} OrganizationForAdminRepository
 * @typedef {import ('../../infrastructure/repositories/tag.repository.js')} TagRepository
 * @typedef {import ('../../infrastructure/credits/repositories/credits-lot-repository.js')} CreditsLotRepository
 * @typedef {import ('../../infrastructure/repositories/network.repository.js')} NetworkRepository
 * @typedef {import ('../../infrastructure/repositories/target-profile-share-repository.js')} TargetProfileShareRepository
 * @typedef {import ('../../infrastructure/repositories/structure.repository.js')} StructureRepository
 * @typedef {import ('../../../shared/infrastructure/repositories/organization-repository.js')} OrganizationRepository
 * @typedef {import ('../../../school/infrastructure/repositories/school-repository.js')} SchoolRepository
 * @typedef {import ('../validators/organization-creation-validator.js')} OrganizationCreationValidator
 * @typedef {import ('../../../shared/infrastructure/repositories/country-repository.js')} CountryRepository
 * @typedef {import ('../services/organization-verification.service.js')} OrganizationVerificationService
 */

const dependenciesToInject = {
  administrationTeamRepository,
  adminMemberRepository,
  organizationValidator,
  organizationCreationValidator,
  accessCodeGenerator,
  campaignsApi,
  campaignStatsApi,
  centerRepository,
  certificationCenterRepository,
  certificationCenterForAdminRepository,
  countryRepository,
  featureRepository,
  dataProtectionOfficerRepository,
  certificationCenterApiRepository,
  complementaryCertificationHabilitationRepository,
  networkRepository,
  organizationForAdminRepository,
  organizationFeatureRepository,
  organizationLearnerRepository,
  organizationLearnerTypeRepository,
  organizationPlacesLotRepository,
  schoolRepository,
  learnersApi,
  organizationRepository,
  organizationTagRepository,
  structureRepository,
  structureCategoryRepository,
  tagRepository,
  targetProfileShareRepository,
  organizationVerificationService,
  creditsLotRepository,
  creditsConsumptionRepository,
};

/** @typedef {typeof dependencies} Dependencies */
const dependencies = Object.assign({}, dependenciesToInject);

import { consumeCredit } from '../credits/usecases/consume-credit.js';
import { createCreditsLot } from '../credits/usecases/create-credits-lot.js';
import { findOrganizationCreditsLot } from '../credits/usecases/find-organization-credits-lot.js';
import { findOrganizationCreditsLotsWithConsumptions } from '../credits/usecases/find-organization-credits-lots-with-consumptions.js';
import { getOrganizationCreditsStatistics } from '../credits/usecases/get-organization-credits-statistics.js';
import { addOrganizationFeatureInBatch } from './add-organization-feature-in-batch.usecase.js';
import { addTagsToOrganizations } from './add-tags-to-organizations.usecase.js';
import { archiveCertificationCenter } from './archive-certification-center.usecase.js';
import { archiveCertificationCentersInBatch } from './archive-certification-centers-in-batch.usecase.js';
import { archiveOrganization } from './archive-organization.usecase.js';
import { archiveOrganizationsInBatch } from './archive-organizations-in-batch.usecase.js';
import { attachCertificationCenterToOrganization } from './attach-certification-center-to-organization.usecase.js';
import { attachChildOrganizationToOrganizationUsecase } from './attach-child-organization-to-organization.usecase.js';
import { createCertificationCenter } from './create-certification-center.usecase.js';
import { createNetwork } from './create-network.usecase.js';
import { createOrganization } from './create-organization.js';
import { createOrganizationsWithTagsAndTargetProfiles } from './create-organizations-with-tags-and-target-profiles.usecase.js';
import { createTag } from './create-tag.js';
import { detachCertificationCenterFromOrganization } from './detach-certification-center-from-organization.usecase.js';
import { detachParentOrganizationFromOrganization } from './detach-parent-organization-from-organization.usecase.js';
import { findActiveOrganizationsByExternalIds } from './find-active-organizations-by-external.ids.js';
import { findAllAdministrationTeams } from './find-all-administration-teams.usecase.js';
import { findAllOrganizationLearnerTypes } from './find-all-organization-learner-types.refactor.js';
import { findAllStructureCategories } from './find-all-structure-categories.usecase.js';
import { findAllTags } from './find-all-tags.usecase.js';
import { findAttachedCertificationCenterForAdmin } from './find-attached-certification-center-for-admin.usecase.js';
import { findAttachedOrganizationsForAdmin } from './find-attached-organizations-for-admin.usecase.js';
import { findChildrenOrganizations } from './find-children-organizations.usecase.js';
import { findNetworkOrganizations } from './find-network-organizations.usecase.js';
import { findOrganizationFeatures } from './find-organization-features.js';
import { findPaginatedFilteredCertificationCenters } from './find-paginated-filtered-certification-centers.usecase.js';
import { findPaginatedFilteredNetworks } from './find-paginated-filtered-networks.usecase.js';
import { findPaginatedFilteredOrganizations } from './find-paginated-filtered-organizations.usecase.js';
import { getCenterForAdmin } from './get-center-for-admin.usecase.js';
import { getNetworkDetails } from './get-network-details.usecase.js';
import { getOrganizationById } from './get-organization-by-id.js';
import { getOrganizationDetails } from './get-organization-details.usecase.js';
import { getOrganizationPlacesStatistics } from './get-organization-places-statistics.usecase.js';
import { getOrganizationStatistics } from './get-organization-statistics.usecase.js';
import { getRecentlyUsedTags } from './get-recently-used-tags.usecase.js';
import { updateCertificationCenter } from './update-certification-center.usecase.js';
import { updateCertificationCenterDataProtectionOfficerInformation } from './update-certification-center-data-protection-officer-information.usecase.js';
import { updateNetwork } from './update-network.usecase.js';
import { updateOrganizationInformation } from './update-organization-information.usecase.js';
import { updateOrganizationsInBatch } from './update-organizations-in-batch.usecase.js';

const usecasesWithoutInjectedDependencies = {
  addOrganizationFeatureInBatch,
  addTagsToOrganizations,
  archiveCertificationCenter,
  archiveCertificationCentersInBatch,
  archiveOrganization,
  archiveOrganizationsInBatch,
  attachCertificationCenterToOrganization,
  attachChildOrganizationToOrganization: attachChildOrganizationToOrganizationUsecase,
  createCertificationCenter,
  createNetwork,
  createOrganization,
  createOrganizationsWithTagsAndTargetProfiles,
  createTag,
  consumeCredit,
  createCreditsLot,
  detachCertificationCenterFromOrganization,
  detachParentOrganizationFromOrganization,
  findActiveOrganizationsByExternalIds,
  findPaginatedFilteredNetworks,
  findAllTags,
  findAttachedCertificationCenterForAdmin,
  findAttachedOrganizationsForAdmin,
  findChildrenOrganizations,
  findNetworkOrganizations,
  findOrganizationCreditsLot,
  findOrganizationFeatures,
  findPaginatedFilteredCertificationCenters,
  findPaginatedFilteredOrganizations,
  findAllAdministrationTeams,
  findAllOrganizationLearnerTypes,
  findAllStructureCategories,
  getCenterForAdmin,
  getNetworkDetails,
  getOrganizationById,
  findOrganizationCreditsLotsWithConsumptions,
  getOrganizationDetails,
  getOrganizationPlacesStatistics,
  getOrganizationStatistics,
  getRecentlyUsedTags,
  updateCertificationCenterDataProtectionOfficerInformation,
  updateCertificationCenter,
  updateNetwork,
  updateOrganizationInformation,
  updateOrganizationsInBatch,
  getOrganizationCreditsStatistics,
};
/**
 * @typedef OrganizationalEntitiesUsecases
 * @property {attachChildOrganizationToOrganizationUsecase} attachChildOrganizationToOrganization
 * @property {attachCertificationCenterToOrganization} attachCertificationCenterToOrganization
 * @property {addOrganizationFeatureInBatch} addOrganizationFeatureInBatch
 * @property {createCertificationCenter} createCertificationCenter
 * @property {createTag} createTag
 * @property {detachCertificationCenterFromOrganization} detachCertificationCenterFromOrganization
 * @property {detachParentOrganizationFromOrganization} detachParentOrganizationFromOrganization
 * @property {findPaginatedFilteredCertificationCenters} findPaginatedFilteredCertificationCenters
 * @property {findAttachedOrganizationsForAdmin} findAttachedOrganizationsForAdmin
 * @property {findAttachedCertificationCenterForAdmin} findAttachedCertificationCenterForAdmin
 * @property {findOrganizationCreditsLot} findOrganizationCreditsLot
 * @property {findOrganizationCreditsLotsWithConsumptions} findOrganizationCreditsLotsWithConsumptions
 * @property {getOrganizationDetails} getOrganizationDetails
 * @property {getOrganizationStatistics} getOrganizationStatistics
 * @property {getNetworkDetails} getNetworkDetails
 * @property {findNetworkOrganizations} findNetworkOrganizations
 * @property {updateOrganizationsInBatch} updateOrganizationsInBatch
 * @property {updateOrganizationInformation} updateOrganizationInformation
 * @property {archiveOrganizationsInBatch} archiveOrganizationsInBatch
 * @property {findPaginatedFilteredNetworks} findPaginatedFilteredNetworks
 * @property {findActiveOrganizationsByExternalIds} findActiveOrganizationsByExternalIds
 */

/**
 * @type {OrganizationalEntitiesUsecases}
 */
const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);

export { usecases };
