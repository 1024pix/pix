/**
 * @typedef {import('./index.js').Services} Services
 * @typedef {import('./index.js').AssessmentSheetRepository} AssessmentSheetRepository
 * @typedef {import('./index.js').VersionApi} VersionApi
 * @typedef {import('./index.js').CalibratedChallengeRepository} CalibratedChallengeRepository
 * @typedef {import('./index.js').AssessmentResultRepository} AssessmentResultRepository
 * @typedef {import('./index.js').sharedCompetenceMarkRepository} SharedCompetenceMarkRepository
 * @typedef {import('./index.js').CertificationAssessmentHistoryRepository} CertificationAssessmentHistoryRepository
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').ComplementaryCertificationCourseResultRepository} ComplementaryCertificationCourseResultRepository
 * @typedef {import('./index.js').ScoringConfigurationRepository} ScoringConfigurationRepository
 * @typedef {import('./index.js').SessionRepository} SessionRepository
 * @typedef {import('./index.js').ComplementaryCertificationScoringCriteriaRepository} ComplementaryCertificationScoringCriteriaRepository
 */

import { FlashAssessmentAlgorithm } from '../../../../irt-engine/domain/models/FlashAssessmentAlgorithm.ts';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NotFinalizedSessionError, NotFoundError } from '../../../../shared/domain/errors.js';
import { SessionAlreadyPublishedError } from '../../../session-management/domain/errors.js';
import { CompetenceMark } from '../../../shared/domain/models/CompetenceMark.js';
import { ComplementaryCertificationCourseResult } from '../../../shared/domain/models/ComplementaryCertificationCourseResult.js';
import { CertificationAssessmentHistory } from '../models/CertificationAssessmentHistory.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {Object} params.event
 */
export async function scoreV3Certification({
  certificationCourseId,
  event,
  services,
  assessmentSheetRepository,
  versionApi,
  calibratedChallengeRepository,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  certificationAssessmentHistoryRepository,
  certificationCourseRepository,
  complementaryCertificationCourseResultRepository,
  scoringConfigurationRepository,
  sessionRepository,
  complementaryCertificationScoringCriteriaRepository,
}) {
  // Injected dependencies are inherited properties: a rest spread would drop them
  await scoreV3Certifications({
    certifications: [{ certificationCourseId, event }],
    services,
    assessmentSheetRepository,
    versionApi,
    calibratedChallengeRepository,
    assessmentResultRepository,
    sharedCompetenceMarkRepository,
    certificationAssessmentHistoryRepository,
    certificationCourseRepository,
    complementaryCertificationCourseResultRepository,
    scoringConfigurationRepository,
    sessionRepository,
    complementaryCertificationScoringCriteriaRepository,
  });
}

/**
 * Scores the certifications one after the other, loading the data shared by a certification version only once.
 *
 * @param {object} params
 * @param {Array<{ certificationCourseId: number, event?: Object }>} params.certifications
 * @param {Services} params.services
 * @param {AssessmentSheetRepository} params.assessmentSheetRepository
 * @param {VersionApi} params.versionApi
 * @param {CalibratedChallengeRepository} params.calibratedChallengeRepository
 * @param {AssessmentResultRepository} params.assessmentResultRepository
 * @param {SharedCompetenceMarkRepository} params.sharedCompetenceMarkRepository
 * @param {CertificationAssessmentHistoryRepository} params.certificationAssessmentHistoryRepository
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {ComplementaryCertificationCourseResultRepository} params.complementaryCertificationCourseResultRepository
 * @param {ScoringConfigurationRepository} params.scoringConfigurationRepository
 * @param {SessionRepository} params.sessionRepository
 * @param {ComplementaryCertificationScoringCriteriaRepository} params.complementaryCertificationScoringCriteriaRepository
 */
export async function scoreV3Certifications({
  certifications,
  services,
  assessmentSheetRepository,
  versionApi,
  calibratedChallengeRepository,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  certificationAssessmentHistoryRepository,
  certificationCourseRepository,
  complementaryCertificationCourseResultRepository,
  scoringConfigurationRepository,
  sessionRepository,
  complementaryCertificationScoringCriteriaRepository,
}) {
  const versionScoringDataById = new Map();

  for (const { certificationCourseId, event } of certifications) {
    const assessmentSheet = await assessmentSheetRepository.findByCertificationCourseId(certificationCourseId);
    if (!assessmentSheet)
      throw new NotFoundError('No AssessmentSheet found for certificationCourseId ' + certificationCourseId);

    if (!versionScoringDataById.has(assessmentSheet.versionId)) {
      versionScoringDataById.set(
        assessmentSheet.versionId,
        await loadVersionScoringData({
          versionId: assessmentSheet.versionId,
          versionApi,
          calibratedChallengeRepository,
          scoringConfigurationRepository,
        }),
      );
    }

    await scoreOneCertification({
      event,
      assessmentSheet,
      ...versionScoringDataById.get(assessmentSheet.versionId),
      services,
      assessmentResultRepository,
      sharedCompetenceMarkRepository,
      certificationAssessmentHistoryRepository,
      certificationCourseRepository,
      complementaryCertificationCourseResultRepository,
      sessionRepository,
      complementaryCertificationScoringCriteriaRepository,
    });
  }
}

async function loadVersionScoringData({
  versionId,
  versionApi,
  calibratedChallengeRepository,
  scoringConfigurationRepository,
}) {
  const version = await versionApi.getById({ id: versionId });
  const calibratedChallenges = await calibratedChallengeRepository.getAllCalibratedChallenges({ version });
  const v3CertificationScoring = await scoringConfigurationRepository.getLatestByVersion({ version });
  return { version, calibratedChallenges, v3CertificationScoring };
}

async function scoreOneCertification({
  event,
  assessmentSheet,
  version,
  calibratedChallenges,
  v3CertificationScoring,
  services,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  certificationAssessmentHistoryRepository,
  certificationCourseRepository,
  complementaryCertificationCourseResultRepository,
  sessionRepository,
  complementaryCertificationScoringCriteriaRepository,
}) {
  await _verifyCertificationIsScorable({
    certificationCourseId: assessmentSheet.certificationCourseId,
    answers: assessmentSheet.answers,
    maximumAssessmentLength: version.challengesConfiguration.maximumAssessmentLength,
    sessionRepository,
  });

  const { allChallenges, askedChallengesWithoutLiveAlerts, challengeCalibrationsWithoutLiveAlerts } =
    await services.findCalibratedChallenges({
      certificationCourseId: assessmentSheet.certificationCourseId,
      assessmentId: assessmentSheet.assessmentId,
      calibratedChallenges,
    });

  const algorithm = new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation: services.flashAlgorithmService,
    configuration: version.challengesConfiguration,
  });

  const [cleaScoringCriteria] = await complementaryCertificationScoringCriteriaRepository.findByCertificationCourseId({
    certificationCourseId: assessmentSheet.certificationCourseId,
  });

  const { coreAssessmentResult, doubleCertificationScoring } = services.handleV3CertificationScoring({
    event,
    assessmentSheet,
    allChallenges,
    askedChallengesWithoutLiveAlerts,
    algorithm,
    v3CertificationScoring,
    cleaScoringCriteria,
  });

  const certificationAssessmentHistory = CertificationAssessmentHistory.fromChallengesAndAnswers({
    algorithm,
    challenges: challengeCalibrationsWithoutLiveAlerts,
    allAnswers: assessmentSheet.answers,
  });

  // We reduce the coverage of the transaction since, before that point, only reads are done
  await DomainTransaction.execute(async () => {
    await certificationAssessmentHistoryRepository.save(certificationAssessmentHistory);

    if (coreAssessmentResult) {
      await _saveV3Result({
        assessmentResult: coreAssessmentResult,
        certificationCourseId: assessmentSheet.certificationCourseId,
        assessmentResultRepository,
        sharedCompetenceMarkRepository,
        certificationCourseRepository,
      });

      if (doubleCertificationScoring) {
        await complementaryCertificationCourseResultRepository.save(
          ComplementaryCertificationCourseResult.from({
            complementaryCertificationCourseId: doubleCertificationScoring.complementaryCertificationCourseId,
            complementaryCertificationBadgeId: doubleCertificationScoring.complementaryCertificationBadgeId,
            source: doubleCertificationScoring.source,
            acquired: doubleCertificationScoring.isAcquired(),
          }),
        );
      }
    }
  });
}

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {SessionRepository} params.sessionRepository
 *
 * @returns {Promise<void>}
 * @throws {NotFoundError}
 * @throws {NotFinalizedSessionError}
 * @throws {SessionAlreadyPublishedError}
 */
async function _verifyCertificationIsScorable({
  certificationCourseId,
  answers,
  maximumAssessmentLength,
  sessionRepository,
}) {
  const session = await sessionRepository.getByCertificationCourseId({ certificationCourseId });

  if (!session) {
    throw new NotFoundError('Session does not exist');
  }

  if (session.isPublished) {
    throw new SessionAlreadyPublishedError();
  }

  const hasCandidateSeenEndScreen = answers.length === maximumAssessmentLength;

  if (!session.isFinalized && !hasCandidateSeenEndScreen) {
    throw new NotFinalizedSessionError();
  }
}

/**
 * @param {object} params
 * @param {AssessmentResult} params.assessmentResult
 * @param {number} params.certificationCourseId
 * @param {AssessmentResultRepository} params.assessmentResultRepository
 * @param {SharedCompetenceMarkRepository} params.sharedCompetenceMarkRepository
 */
async function _saveV3Result({
  assessmentResult,
  certificationCourseId,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
}) {
  const newAssessmentResult = await assessmentResultRepository.save({
    certificationCourseId,
    assessmentResult,
  });

  const competenceMarksToSave = assessmentResult.competenceMarks.map(
    (competenceMark) => new CompetenceMark({ ...competenceMark, assessmentResultId: newAssessmentResult.id }),
  );

  await sharedCompetenceMarkRepository.saveMany({
    competenceMarks: competenceMarksToSave,
  });
}
