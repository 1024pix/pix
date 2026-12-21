import * as mailService from '../../../../../src/certification/shared/domain/services/mail-service.js';
import { injectDependencies } from '../../../../shared/infrastructure/utils/dependency-injection.js';
import * as targetProfileHistoryRepository from '../../../shared/infrastructure/repositories/target-profile-history-repository.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as attachableTargetProfileRepository from '../../infrastructure/repositories/attachable-target-profiles-repository.js';
import * as calibratedChallengesRepository from '../../infrastructure/repositories/calibrated-challenges-repository.js';
import * as certificationFrameworksChallengesRepository from '../../infrastructure/repositories/certification-frameworks-challenges-repository.js';
import * as calibrationRepository from '../../infrastructure/repositories/calibration-repository.js';
import * as calibrationVersionRepository from '../../infrastructure/repositories/calibration-version-repository.ts';
import * as centerRepository from '../../infrastructure/repositories/center-repository.js';
import * as certificationCoursesToScoreRepository from '../../infrastructure/repositories/certification-courses-to-score-repository.js';
import * as certificationFrameworksChallengesRepository from '../../infrastructure/repositories/certification-frameworks-challenges-repository.js';
import * as certificationInfoRepository from '../../infrastructure/repositories/certification-info-repository.js';
import * as complementaryCertificationBadgesRepository from '../../infrastructure/repositories/complementary-certification-badge-repository.js';
import * as complementaryCertificationForTargetProfileAttachmentRepository from '../../infrastructure/repositories/complementary-certification-for-target-profile-attachment-repository.js';
import * as complementaryCertificationRepository from '../../infrastructure/repositories/complementary-certification-repository.js';
import { scoreCertificationJobRepository } from '../../infrastructure/repositories/jobs/score-certification-job-repository.js';
import * as organizationRepository from '../../infrastructure/repositories/organization-repository.js';
import * as ScoBlockedAccessDatesRepository from '../../infrastructure/repositories/sco-blocked-access-dates-repository.js';
import * as versionDetailsRepository from '../../infrastructure/repositories/version-details-repository.js';
import * as versionRepository from '../../infrastructure/repositories/version-repository.js';
import { activateVersion } from './activate-version.js';
import { attachBadges } from './attach-badges.js';
import { createDraft } from './create-draft.js';
import { createOrUpdateCalibrationVersion } from './create-or-update-calibration-version.ts';
import { deleteCalibrationVersion } from './delete-calibration-version.ts';
import { deleteVersion } from './delete-version.js';
import { exportScoWhitelist } from './export-sco-whitelist.js';
import { findComplementaryCertifications } from './find-complementary-certifications.js';
import { generateCalibrationReportCheck } from './generate-calibration-report-check.js';
import { getCalibrationScoringConfiguration } from './get-calibration-scoring-configuration.js';
import { getComplementaryCertificationForTargetProfileAttachmentRepository } from './get-complementary-certification-for-target-profile-attachment.js';
import { getComplementaryCertificationTargetProfileHistory } from './get-complementary-certification-target-profile-history.js';
import { getInfo } from './get-info.js';
import { getScoBlockedAccessDates } from './get-sco-blocked-access-dates.js';
import { getVersionById } from './get-version-by-id.js';
import { importScoWhitelist } from './import-sco-whitelist.js';
import { saveScoringConfiguration } from './save-scoring-configuration.js';
import { searchAttachableTargetProfiles } from './search-attachable-target-profiles.js';
import { sendTargetProfileNotifications } from './send-target-profile-notifications.js';
import { updateCalibrationVersionScoring } from './update-calibration-version-scoring.ts';
import { updateScoBlockedAccessDate } from './update-sco-blocked-access-date.js';
import { updateVersion } from './update-version.js';
import { updateVersionComment } from './update-version-comment.js';

/**
 *
 * Using {@link https://jsdoc.app/tags-type "Closure Compiler's syntax"} to document injected dependencies
 *
 * @typedef {attachableTargetProfileRepository} AttachableTargetProfileRepository
 * @typedef {candidateRepository} CandidateRepository
 * @typedef {centerRepository} CenterRepository
 * @typedef {complementaryCertificationRepository} ComplementaryCertificationRepository
 * @typedef {complementaryCertificationBadgesRepository} ComplementaryCertificationBadgesRepository
 * @typedef {complementaryCertificationForTargetProfileAttachmentRepository} ComplementaryCertificationForTargetProfileAttachmentRepository
 * @typedef {mailService} MailService
 * @typedef {organizationRepository} OrganizationRepository
 * @typedef {ScoBlockedAccessDatesRepository} ScoBlockedAccessDatesRepository
 * @typedef {versionRepository} VersionRepository
 * @typedef {versionDetailsRepository} VersionDetailsRepository
 * @typedef {calibrationRepository} CalibrationRepository
 * @typedef {calibrationVersionRepository} CalibrationVersionRepository
 * @typedef {calibratedChallengesRepository} CalibratedChallengesRepository
 **/
const dependencies = {
  certificationFrameworksChallengesRepository,
  attachableTargetProfileRepository,
  certificationCoursesToScoreRepository,
  scoreCertificationJobRepository,
  centerRepository,
  ScoBlockedAccessDatesRepository,
  certificationInfoRepository,
  complementaryCertificationBadgesRepository,
  complementaryCertificationForTargetProfileAttachmentRepository,
  complementaryCertificationRepository,
  mailService,
  organizationRepository,
  targetProfileHistoryRepository,
  versionRepository,
  versionDetailsRepository,
  calibrationRepository,
  calibrationVersionRepository,
};

const usecasesWithoutInjectedDependencies = {
  activateVersion,
  attachBadges,
  createDraft,
  deleteCalibrationVersion,
  deleteVersion,
  exportScoWhitelist,
  findComplementaryCertifications,
  getCalibrationScoringConfiguration,
  getComplementaryCertificationForTargetProfileAttachmentRepository,
  getComplementaryCertificationTargetProfileHistory,
  getInfo,
  getScoBlockedAccessDates,
  getVersionById,
  importScoWhitelist,
  searchAttachableTargetProfiles,
  sendTargetProfileNotifications,
  updateScoBlockedAccessDate,
  saveScoringConfiguration,
  createOrUpdateCalibrationVersion,
  updateCalibrationVersionScoring,
  updateVersion,
  updateVersionComment,
  generateCalibrationReportCheck,
};

export const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);
