import { authenticationSessionService } from '../../../../identity-access-management/domain/services/authentication-session.service.js';
import * as obfuscationService from '../../../../identity-access-management/domain/services/obfuscation-service.js';
import * as passwordGenerator from '../../../../identity-access-management/domain/services/password-generator.service.js';
import * as userService from '../../../../identity-access-management/domain/services/user-service.js';
import {
  UsernameAssignerService,
  UsernameGeneratorService,
} from '../../../../identity-access-management/domain/services/username-assigner-service.ts';
import { accountRecoveryDemandRepository } from '../../../../identity-access-management/infrastructure/repositories/account-recovery-demand.repository.js';
import * as authenticationMethodRepository from '../../../../identity-access-management/infrastructure/repositories/authentication-method.repository.js';
import { emailValidationDemandRepository } from '../../../../identity-access-management/infrastructure/repositories/email-validation-demand.repository.js';
import { lastUserApplicationConnectionsRepository } from '../../../../identity-access-management/infrastructure/repositories/last-user-application-connections.repository.js';
import * as userRepository from '../../../../identity-access-management/infrastructure/repositories/user.repository.js';
import * as userLoginRepository from '../../../../identity-access-management/infrastructure/repositories/user-login-repository.js';
import { userToCreateRepository } from '../../../../identity-access-management/infrastructure/repositories/user-to-create.repository.js';
import { tagRepository } from '../../../../organizational-entities/infrastructure/repositories/tag.repository.js';
import * as combinedCourseRepository from '../../../../quest/infrastructure/repositories/combined-courses/combined-course-repository.js';
import { cryptoService } from '../../../../shared/domain/services/crypto-service.js';
import { mailService } from '../../../../shared/domain/services/mail-service.js';
import * as userReconciliationService from '../../../../shared/domain/services/user-reconciliation-service.js';
/** TODO
 * Internal API Needed For
 * campaignRepository.getByCode
 * groupRepository.findByOrganizationId
 * combinedCourseRepository.getByCode
 */
import * as passwordValidator from '../../../../shared/domain/validators/password-validator.js';
import * as userValidator from '../../../../shared/domain/validators/user-validator.js';
import * as featureRepository from '../../../../shared/infrastructure/repositories/feature-repository.js';
import * as organizationRepository from '../../../../shared/infrastructure/repositories/organization-repository.js';
import * as studentRepository from '../../../../shared/infrastructure/repositories/student-repository.js';
import { generateCode } from '../../../../shared/infrastructure/utils/code-generator.ts';
import * as writeCsvUtils from '../../../../shared/infrastructure/utils/csv/write-csv-utils.js';
import { injectDependencies } from '../../../../shared/infrastructure/utils/dependency-injection.js';
import * as emailRepository from '../../../../shared/mail/infrastructure/repositories/email.repository.js';
import * as membershipRepository from '../../../../team/infrastructure/repositories/membership.repository.js';
import * as campaignRepository from '../../../campaign/infrastructure/repositories/campaign-repository.js';
import * as divisionRepository from '../../../campaign/infrastructure/repositories/division-repository.js';
import * as groupRepository from '../../../campaign/infrastructure/repositories/group-repository.js';
import * as campaignParticipationOverviewRepository from '../../../campaign-participation/infrastructure/repositories/campaign-participation-overview-repository.js';
import * as organizationLearnerImportFormatRepository from '../../../learner-management/infrastructure/repositories/organization-learner-import-format-repository.js';
import * as prescriptionOrganizationLearnerRepository from '../../../learner-management/infrastructure/repositories/organization-learner-repository.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as analysisRepository from '../../infrastructure/repositories/analysis-repository.js';
import { repositories } from '../../infrastructure/repositories/index.js';
import * as organizationLearnerActivityRepository from '../../infrastructure/repositories/organization-learner-activity-repository.js';
import * as organizationLearnerFeatureRepository from '../../infrastructure/repositories/organization-learner-feature-repository.js';
import { organizationLearnerIdentityRepository } from '../../infrastructure/repositories/organization-learner-identity.repository.js';
import * as libOrganizationLearnerRepository from '../../infrastructure/repositories/organization-learner-repository.js';
import * as organizationParticipantRepository from '../../infrastructure/repositories/organization-participant-repository.js';
import * as registrationOrganizationLearnerRepository from '../../infrastructure/repositories/registration-organization-learner-repository.js';
import * as scoOrganizationParticipantRepository from '../../infrastructure/repositories/sco-organization-participant-repository.js';
import * as supOrganizationParticipantRepository from '../../infrastructure/repositories/sup-organization-participant-repository.js';
import { scoAccountRecoveryService } from '../services/sco-account-recovery.service.js';

const dependencies = {
  accountRecoveryDemandRepository,
  analysisRepository,
  authenticationSessionService,
  divisionRepository,
  cryptoService,
  emailValidationDemandRepository,
  emailRepository,
  featureRepository,
  userValidator,
  groupRepository,
  mailService,
  membershipRepository,
  supOrganizationParticipantRepository,
  scoOrganizationParticipantRepository,
  libOrganizationLearnerRepository,
  organizationRepository,
  organizationParticipantRepository,
  organizationLearnerActivityRepository,
  organizationFeaturesRepository: repositories.organizationFeaturesRepository,
  organizationLearnerRepository: repositories.organizationLearnerRepository,
  organizationToJoinRepository: repositories.organizationToJoinRepository,
  organizationLearnerFeatureRepository,
  organizationLearnerIdentityRepository,
  organizationLearnerImportFormatRepository,
  passwordGenerator,
  campaignRepository,
  campaignParticipationOverviewRepository,
  registrationOrganizationLearnerRepository,
  combinedCourseRepository,
  tagRepository,
  userService,
  authenticationMethodRepository,
  userRepository,
  lastUserApplicationConnectionsRepository,
  userToCreateRepository,
  userLoginRepository,
  prescriptionOrganizationLearnerRepository,
  scoAccountRecoveryService,
  studentRepository,
  obfuscationService,
  passwordValidator,
  writeCsvUtils,
  userReconciliationService,
  usernameAssignerService: new UsernameAssignerService({ userRepository, generateCode }),
  usernameGeneratorService: new UsernameGeneratorService({ userRepository, generateCode }),
};

import { checkScoAccountRecovery } from './check-sco-account-recovery.usecase.js';
import { createAndReconcileUserToOrganizationLearner } from './create-and-reconcile-user-to-organization-learner.js';
import { createOrganizationLearnerFeature } from './create-organization-learner-feature.js';
import { createUserAndReconcileToOrganizationLearnerFromExternalUser } from './create-user-and-reconcile-to-organization-learner-from-external-user.js';
import { findAssociationBetweenUserAndOrganizationLearner } from './find-association-between-user-and-organization-learner.js';
import { findDivisionsByOrganization } from './find-divisions-by-organization.js';
import { findGroupsByOrganization } from './find-groups-by-organization.js';
import { findOrganizationLearnersByOrganizationUAI } from './find-organization-learners-by-organization-uai.js';
import { findOrganizationLearnersByUserId } from './find-organization-learners-by-user-id.js';
import { findOrganizationLearnersForAdmin } from './find-organization-learners-for-admin.js';
import { findOrganizationLearnersWithOrganizationByUserId } from './find-organization-learners-with-organization.js';
import { findPaginatedFilteredAttestationParticipantsStatus } from './find-paginated-filtered-attestation-participants-status.js';
import { findPaginatedFilteredParticipants } from './find-paginated-filtered-participants.js';
import { findPaginatedFilteredScoParticipants } from './find-paginated-filtered-sco-participants.js';
import { findPaginatedFilteredSupParticipants } from './find-paginated-filtered-sup-participants.js';
import { findPaginatedOrganizationLearners } from './find-paginated-organization-learners.js';
import { generateOrganizationLearnersUsernameAndTemporaryPassword } from './generate-organization-learners-username-and-temporary-password.js';
import { generateResetOrganizationLearnersPasswordCsvContent } from './generate-reset-organization-learners-password-cvs-content.js';
import { generateUsername } from './generate-username.js';
import { generateUsernameWithTemporaryPassword } from './generate-username-with-temporary-password.js';
import { getAnalysisByTubes } from './get-analysis-by-tubes.js';
import { getAttestationPdfFromFilters } from './get-attestation-pdf-from-filters.js';
import { getOrganizationLearner } from './get-organization-learner.js';
import { getOrganizationLearnerActivity } from './get-organization-learner-activity.js';
import { getOrganizationToJoin } from './get-organization-to-join.js';
import { sendEmailForAccountRecovery } from './send-email-for-account-recovery.usecase.js';
import { unblockOrganizationLearnerAccount } from './unblock-organization-learner-account.js';
import { unlinkOrganizationLearnerFeature } from './unlink-organization-learner-feature.js';
import { updateOrganizationLearnerDependentUserPassword } from './update-organization-learner-dependent-user-password.js';

const usecasesWithoutInjectedDependencies = {
  checkScoAccountRecovery,
  createAndReconcileUserToOrganizationLearner,
  createOrganizationLearnerFeature,
  createUserAndReconcileToOrganizationLearnerFromExternalUser,
  findAssociationBetweenUserAndOrganizationLearner,
  findDivisionsByOrganization,
  findGroupsByOrganization,
  findOrganizationLearnersByOrganizationUAI,
  findOrganizationLearnersByUserId,
  findOrganizationLearnersWithOrganizationByUserId,
  findPaginatedFilteredAttestationParticipantsStatus,
  findPaginatedFilteredParticipants,
  findPaginatedFilteredScoParticipants,
  findPaginatedFilteredSupParticipants,
  findPaginatedOrganizationLearners,
  findOrganizationLearnersForAdmin,
  generateOrganizationLearnersUsernameAndTemporaryPassword,
  generateResetOrganizationLearnersPasswordCsvContent,
  generateUsername,
  generateUsernameWithTemporaryPassword,
  getAnalysisByTubes,
  getAttestationPdfFromFilters,
  getOrganizationLearner,
  getOrganizationLearnerActivity,
  getOrganizationToJoin,
  sendEmailForAccountRecovery,
  unblockOrganizationLearnerAccount,
  unlinkOrganizationLearnerFeature,
  updateOrganizationLearnerDependentUserPassword,
};
const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);

export { usecases };
