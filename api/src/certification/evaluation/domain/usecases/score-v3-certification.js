/**
 * @typedef {import('./index.js').Services} Services
 * @typedef {import('./index.js').AssessmentSheetRepository} AssessmentSheetRepository
 * @typedef {import('./index.js').VersionApi} VersionApi
 * @typedef {import('./index.js').CalibratedChallengeRepository} CalibratedChallengeRepository
 * @typedef {import('./index.js').ChallengeCalibrationRepository} ChallengeCalibrationRepository
 * @typedef {import('./index.js').CertificationChallengeLiveAlertRepository} CertificationChallengeLiveAlertRepository
 * @typedef {import('./index.js').AssessmentResultRepository} AssessmentResultRepository
 * @typedef {import('./index.js').sharedCompetenceMarkRepository} SharedCompetenceMarkRepository
 * @typedef {import('./index.js').CertificationAssessmentHistoryRepository} CertificationAssessmentHistoryRepository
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
  challengeCalibrationRepository,
  certificationChallengeLiveAlertRepository,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  certificationAssessmentHistoryRepository,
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
    challengeCalibrationRepository,
    certificationChallengeLiveAlertRepository,
    assessmentResultRepository,
    sharedCompetenceMarkRepository,
    certificationAssessmentHistoryRepository,
    complementaryCertificationCourseResultRepository,
    scoringConfigurationRepository,
    sessionRepository,
    complementaryCertificationScoringCriteriaRepository,
  });
}

/**
 * Scores the certifications with a constant number of queries: every read is done for all the certifications at once
 * (the data of a certification version once per version), the scoring is computed in memory,
 * then every write is done for all the certifications at once.
 * Nothing is written if one of the certifications cannot be scored.
 *
 * @param {object} params
 * @param {Array<{ certificationCourseId: number, event?: Object }>} params.certifications
 * @param {Services} params.services
 * @param {AssessmentSheetRepository} params.assessmentSheetRepository
 * @param {VersionApi} params.versionApi
 * @param {CalibratedChallengeRepository} params.calibratedChallengeRepository
 * @param {ChallengeCalibrationRepository} params.challengeCalibrationRepository
 * @param {CertificationChallengeLiveAlertRepository} params.certificationChallengeLiveAlertRepository
 * @param {AssessmentResultRepository} params.assessmentResultRepository
 * @param {SharedCompetenceMarkRepository} params.sharedCompetenceMarkRepository
 * @param {CertificationAssessmentHistoryRepository} params.certificationAssessmentHistoryRepository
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
  challengeCalibrationRepository,
  certificationChallengeLiveAlertRepository,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  certificationAssessmentHistoryRepository,
  complementaryCertificationCourseResultRepository,
  scoringConfigurationRepository,
  sessionRepository,
  complementaryCertificationScoringCriteriaRepository,
}) {
  const certificationCourseIds = certifications.map(({ certificationCourseId }) => certificationCourseId);

  const assessmentSheets = await assessmentSheetRepository.findByCertificationCourseIds(certificationCourseIds);
  const assessmentSheetByCertificationCourseId = new Map(
    assessmentSheets.map((assessmentSheet) => [assessmentSheet.certificationCourseId, assessmentSheet]),
  );
  for (const certificationCourseId of certificationCourseIds) {
    if (!assessmentSheetByCertificationCourseId.has(certificationCourseId)) {
      throw new NotFoundError('No AssessmentSheet found for certificationCourseId ' + certificationCourseId);
    }
  }

  const sessions = await sessionRepository.findByIds({
    ids: [...new Set(assessmentSheets.map(({ sessionId }) => sessionId))],
  });
  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const versionScoringDataById = await loadVersionsScoringData({
    versionIds: [...new Set(assessmentSheets.map(({ versionId }) => versionId))],
    versionApi,
    calibratedChallengeRepository,
    scoringConfigurationRepository,
  });

  for (const assessmentSheet of assessmentSheets) {
    verifyCertificationIsScorable({
      session: sessionById.get(assessmentSheet.sessionId),
      answers: assessmentSheet.answers,
      maximumAssessmentLength: versionScoringDataById.get(assessmentSheet.versionId).version.challengesConfiguration
        .maximumAssessmentLength,
    });
  }

  const challengeCalibrationsByCertificationCourseId =
    await challengeCalibrationRepository.findByCertificationCourseIds({ certificationCourseIds });
  const validatedLiveAlertChallengeIdsByAssessmentId =
    await certificationChallengeLiveAlertRepository.findValidatedChallengeIdsByAssessmentIds({
      assessmentIds: assessmentSheets.map(({ assessmentId }) => assessmentId),
    });
  const scoringCriteriaByCertificationCourseId =
    await complementaryCertificationScoringCriteriaRepository.findByCertificationCourseIds({ certificationCourseIds });

  const scorings = certifications.map(({ certificationCourseId, event }) => {
    const assessmentSheet = assessmentSheetByCertificationCourseId.get(certificationCourseId);
    return scoreOneCertification({
      event,
      assessmentSheet,
      ...versionScoringDataById.get(assessmentSheet.versionId),
      challengeCalibrations: challengeCalibrationsByCertificationCourseId.get(certificationCourseId) ?? [],
      validatedLiveAlertChallengeIds:
        validatedLiveAlertChallengeIdsByAssessmentId.get(assessmentSheet.assessmentId) ?? [],
      cleaScoringCriteria: scoringCriteriaByCertificationCourseId.get(certificationCourseId)?.[0],
      services,
    });
  });

  // We reduce the coverage of the transaction since, before that point, only reads are done
  await DomainTransaction.execute(async () => {
    await certificationAssessmentHistoryRepository.saveMany(
      scorings.map(({ certificationAssessmentHistory }) => certificationAssessmentHistory),
    );
    await saveV3Results({
      scorings: scorings.filter(({ coreAssessmentResult }) => coreAssessmentResult),
      assessmentResultRepository,
      sharedCompetenceMarkRepository,
      complementaryCertificationCourseResultRepository,
    });
  });
}

async function loadVersionsScoringData({
  versionIds,
  versionApi,
  calibratedChallengeRepository,
  scoringConfigurationRepository,
}) {
  const versionScoringDataById = new Map();
  for (const versionId of versionIds) {
    const version = await versionApi.getById({ id: versionId });
    const calibratedChallenges = await calibratedChallengeRepository.getAllCalibratedChallenges({ version });
    const v3CertificationScoring = await scoringConfigurationRepository.getLatestByVersion({ version });
    versionScoringDataById.set(versionId, { version, calibratedChallenges, v3CertificationScoring });
  }
  return versionScoringDataById;
}

function scoreOneCertification({
  event,
  assessmentSheet,
  version,
  calibratedChallenges,
  v3CertificationScoring,
  challengeCalibrations,
  validatedLiveAlertChallengeIds,
  cleaScoringCriteria,
  services,
}) {
  const { allChallenges, askedChallengesWithoutLiveAlerts, challengeCalibrationsWithoutLiveAlerts } =
    services.selectCalibratedChallenges({
      calibratedChallenges,
      challengeCalibrations,
      validatedLiveAlertChallengeIds,
    });

  const algorithm = new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation: services.flashAlgorithmService,
    configuration: version.challengesConfiguration,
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

  return { assessmentSheet, certificationAssessmentHistory, coreAssessmentResult, doubleCertificationScoring };
}

/**
 * @throws {NotFoundError}
 * @throws {NotFinalizedSessionError}
 * @throws {SessionAlreadyPublishedError}
 */
function verifyCertificationIsScorable({ session, answers, maximumAssessmentLength }) {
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

async function saveV3Results({
  scorings,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  complementaryCertificationCourseResultRepository,
}) {
  const savedAssessmentResults = await assessmentResultRepository.saveMany(
    scorings.map(({ assessmentSheet, coreAssessmentResult }) => ({
      certificationCourseId: assessmentSheet.certificationCourseId,
      assessmentResult: coreAssessmentResult,
    })),
  );

  const savedAssessmentResultIdByAssessmentId = new Map(
    savedAssessmentResults.map(({ id, assessmentId }) => [assessmentId, id]),
  );
  await sharedCompetenceMarkRepository.saveMany({
    competenceMarks: scorings.flatMap(({ coreAssessmentResult }) =>
      coreAssessmentResult.competenceMarks.map(
        (competenceMark) =>
          new CompetenceMark({
            ...competenceMark,
            assessmentResultId: savedAssessmentResultIdByAssessmentId.get(coreAssessmentResult.assessmentId),
          }),
      ),
    ),
  });

  await complementaryCertificationCourseResultRepository.saveMany(
    scorings
      .filter(({ doubleCertificationScoring }) => doubleCertificationScoring)
      .map(({ doubleCertificationScoring }) =>
        ComplementaryCertificationCourseResult.from({
          complementaryCertificationCourseId: doubleCertificationScoring.complementaryCertificationCourseId,
          complementaryCertificationBadgeId: doubleCertificationScoring.complementaryCertificationBadgeId,
          source: doubleCertificationScoring.source,
          acquired: doubleCertificationScoring.isAcquired(),
        }),
      ),
  );
}
