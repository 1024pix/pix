import { injectDependencies } from '../../../../shared/infrastructure/utils/dependency-injection.js';
import * as sessionEnrolmentRepository from '../../../enrolment/infrastructure/repositories/session-repository.js';
import * as sharedCertificationCourseRepository from '../../../shared/infrastructure/repositories/certification-course-repository.js';
import * as certificationReportRepository from '../../../shared/infrastructure/repositories/certification-report-repository.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as organizationLearnerAdapter from '../../infrastructure/adapters/organization-learner-adapter.ts';
import * as sessionAuthorizationAdapter from '../../infrastructure/adapters/session-authorization-adapter.js';
import * as certificateRepository from '../../infrastructure/repositories/certificate-repository.js';
import * as certificateSummaryRepository from '../../infrastructure/repositories/certificate-summary-repository.js';
import * as certificationCourseRepository from '../../infrastructure/repositories/certification-course-repository.js';
import * as certificationLivretScolaireRepository from '../../infrastructure/repositories/certification-livret-scolaire-repository.js';
import * as certificationResultForCsvRepository from '../../infrastructure/repositories/certification-result-for-csv-repository.ts';
import * as certificationResultRepository from '../../infrastructure/repositories/certification-result-repository.js';
import * as cleaCertifiedCandidateRepository from '../../infrastructure/repositories/clea-certified-candidate-repository.js';
import * as competenceTreeRepository from '../../infrastructure/repositories/competence-tree-repository.js';
import * as newCertificationResultRepository from '../../infrastructure/repositories/new-certification-result-repository.ts';
import * as parcoursupCertificationResultRepository from '../../infrastructure/repositories/parcoursup-certification-result-repository.js';
import * as resultRecipientRepository from '../../infrastructure/repositories/result-recipient-repository.js';
import * as scoCertificationCandidateRepository from '../../infrastructure/repositories/sco-certification-candidate-repository.js';
import * as sessionForResultsSharingRepository from '../../infrastructure/repositories/session-for-results-sharing-repository.js';
import { getSessionCertificationResultsCsv } from '../../infrastructure/utils/csv/certification-results/get-session-certification-results-csv.js';
import { detachOrganizationLearnersFromCertificationResults } from './detach-organization-learners-from-certification-results.ts';
import { detachUserFromCertificationResults } from './detach-user-from-certification-results.ts';
import { filterPublishedSessionIds } from './filter-published-session-ids.js';
import { findCertificatesForDivision } from './find-certificates-for-division.js';
import { findUserCertificateSummaries } from './find-user-certificate-summaries.js';
import { findUserCertificationCourses } from './find-user-certification-courses.js';
import { getCertificate } from './get-certificate.js';
import { getCertificatePDF } from './get-certificate-pdf.js';
import { getCertificatesForSession } from './get-certificates-for-session.js';
import { getCertificationCourseByVerificationCode } from './get-certification-course-by-verification-code.js';
import { getCertificationCourseVersion } from './get-certification-course-version.js';
import { getCertificationResultForParcoursup } from './get-certification-result-for-parcoursup.js';
import { getCertificationResultsForDivision } from './get-certification-results-for-division.js';
import { getCertificationsResultsForLivretScolaire } from './get-certifications-results-for-livret-scolaire.js';
import { getCleaCertifiedCandidateBySession } from './get-clea-certified-candidate-by-session.js';
import { getPrivateCertificate } from './get-private-certificate.js';
import { getScoCertificationResultsByDivision } from './get-sco-certification-results-by-division.js';
import { getSessionCertificationReports } from './get-session-certification-reports.js';
import { getSessionResults } from './get-session-results.ts';
import { getSessionResultsForRecipient } from './get-session-results-for-recipient.js';
import { getShareableCertificate } from './get-shareable-certificate.js';
import { updateEduV2ExternalJuryResult } from './update-edu-v2-external-jury-result.ts';
import { updateEduV3ExternalJuryResult } from './update-edu-v3-external-jury-result.ts';

/**
 * Using {@link https://jsdoc.app/tags-type "Closure Compiler's syntax"} to document injected dependencies
 *
 * @typedef {sessionAuthorizationAdapter} SessionAuthorizationAdapter
 * @typedef {certificationResultRepository} CertificationResultRepository
 * @typedef {scoCertificationCandidateRepository} ScoCertificationCandidateRepository
 * @typedef {certificationCourseRepository} CertificationCourseRepository
 * @typedef {sharedCertificationCourseRepository} SharedCertificationCourseRepository
 * @typedef {certificateRepository} CertificateRepository
 * @typedef {parcoursupCertificationResultRepository} ParcoursupCertificationResultRepository
 * @typedef {certificationReportRepository} CertificationReportRepository
 * @typedef {cleaCertifiedCandidateRepository} CleaCertifiedCandidateRepository
 * @typedef {sessionEnrolmentRepository} SessionEnrolmentRepository
 * @typedef {resultRecipientRepository} resultRecipientRepository
 * @typedef {certificationLivretScolaireRepository} CertificationLivretScolaireRepository
 * @typedef {competenceTreeRepository} CompetenceTreeRepository
 * @typedef {certificateSummaryRepository} CertificateSummaryRepository
 * @typedef {sessionForResultsSharingRepository} SessionForResultsSharingRepository
 * @typedef {sessionAuthorizationAdapter} SessionAuthorizationAdapter
 * @typedef {organizationLearnerAdapter} OrganizationLearnerAdapter
 * @typedef {certificationResultForCsvRepository} CertificationResultForCsvRepository
 * @typedef {newCertificationResultRepository} NewCertificationResultRepository
 **/

const dependencies = {
  certificationResultForCsvRepository,
  certificationCourseRepository,
  sharedCertificationCourseRepository,
  certificationResultRepository,
  scoCertificationCandidateRepository,
  certificateRepository,
  parcoursupCertificationResultRepository,
  certificationReportRepository,
  cleaCertifiedCandidateRepository,
  sessionEnrolmentRepository,
  resultRecipientRepository,
  sessionAuthorizationAdapter,
  organizationLearnerAdapter,
  sessionForResultsSharingRepository,
  competenceTreeRepository,
  certificationLivretScolaireRepository,
  certificateSummaryRepository,
  newCertificationResultRepository,
};

const usecasesWithoutInjectedDependencies = {
  detachOrganizationLearnersFromCertificationResults,
  detachUserFromCertificationResults,
  filterPublishedSessionIds,
  findCertificatesForDivision,
  findUserCertificateSummaries,
  findUserCertificationCourses,
  getCertificate,
  getCertificatePDF,
  getCertificatesForSession,
  getCertificationCourseByVerificationCode,
  getCertificationCourseVersion,
  getCertificationResultForParcoursup,
  getCertificationsResultsForLivretScolaire,
  getCleaCertifiedCandidateBySession,
  getPrivateCertificate,
  getScoCertificationResultsByDivision,
  getSessionCertificationReports,
  getSessionCertificationResultsCsv,
  getShareableCertificate,
  getSessionResultsForRecipient,
  getSessionResults,
  getCertificationResultsForDivision,
  updateEduV2ExternalJuryResult,
  updateEduV3ExternalJuryResult,
};

const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);

export { usecases };
