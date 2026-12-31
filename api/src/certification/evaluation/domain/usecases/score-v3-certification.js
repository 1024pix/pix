/**
 * @typedef {import('./index.js').Services} Services
 * @typedef {import('./index.js').AssessmentSheetRepository} AssessmentSheetRepository
 * @typedef {import('./index.js').VersionApi} VersionApi
 * @typedef {import('./index.js').AssessmentResultRepository} AssessmentResultRepository
 * @typedef {import('./index.js').sharedCompetenceMarkRepository} SharedCompetenceMarkRepository
 * @typedef {import('./index.js').CertificationAssessmentHistoryRepository} CertificationAssessmentHistoryRepository
 * @typedef {import('./index.js').ExportCertificationChallengeCapacitiesJobRepository} ExportCertificationChallengeCapacitiesJobRepository
 * @typedef {import('./index.js').CertificationCourseRepository} CertificationCourseRepository
 * @typedef {import('./index.js').ComplementaryCertificationCourseResultRepository} ComplementaryCertificationCourseResultRepository
 * @typedef {import('./index.js').ScoringConfigurationRepository} ScoringConfigurationRepository
 * @typedef {import('./index.js').SessionRepository} SessionRepository
 * @typedef {import('./index.js').ComplementaryCertificationScoringCriteriaRepository} ComplementaryCertificationScoringCriteriaRepository
 */

import { FlashAssessmentAlgorithm } from '../../../../irt-engine/domain/models/FlashAssessmentAlgorithm.ts';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NotFinalizedSessionError, NotFoundError } from '../../../../shared/domain/errors.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { SessionAlreadyPublishedError } from '../../../session-management/domain/errors.js';
import { CompetenceMark } from '../../../shared/domain/models/CompetenceMark.js';
import { ComplementaryCertificationCourseResult } from '../../../shared/domain/models/ComplementaryCertificationCourseResult.js';
import { CertificationAssessmentHistory } from '../models/CertificationAssessmentHistory.js';
import { ExportCertificationChallengeCapacitiesJob } from '../models/ExportCertificationChallengeCapacitiesJob.ts';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {Object} params.event
 * @param {Services} params.services
 * @param {AssessmentSheetRepository} params.assessmentSheetRepository
 * @param {VersionApi} params.versionApi
 * @param {AssessmentResultRepository} params.assessmentResultRepository
 * @param {SharedCompetenceMarkRepository} params.sharedCompetenceMarkRepository
 * @param {CertificationAssessmentHistoryRepository} params.certificationAssessmentHistoryRepository
 * @param {ExportCertificationChallengeCapacitiesJobRepository} params.exportCertificationChallengeCapacitiesJobRepository
 * @param {CertificationCourseRepository} params.certificationCourseRepository
 * @param {ComplementaryCertificationCourseResultRepository} params.complementaryCertificationCourseResultRepository
 * @param {ScoringConfigurationRepository} params.scoringConfigurationRepository
 * @param {SessionRepository} params.sessionRepository
 * @param {ComplementaryCertificationScoringCriteriaRepository} params.complementaryCertificationScoringCriteriaRepository
 */
export async function scoreV3Certification({
  event,
  certificationCourseId,
  services,
  assessmentSheetRepository,
  versionApi,
  assessmentResultRepository,
  sharedCompetenceMarkRepository,
  certificationAssessmentHistoryRepository,
  exportCertificationChallengeCapacitiesJobRepository,
  certificationCourseRepository,
  complementaryCertificationCourseResultRepository,
  scoringConfigurationRepository,
  sessionRepository,
  complementaryCertificationScoringCriteriaRepository,
}) {
  const assessmentSheet = await assessmentSheetRepository.findByCertificationCourseId(certificationCourseId);
  if (!assessmentSheet)
    throw new NotFoundError('No AssessmentSheet found for certificationCourseId ' + certificationCourseId);

  const version = await versionApi.getById({ id: assessmentSheet.versionId });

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
      version,
    });

  const algorithm = new FlashAssessmentAlgorithm({
    flashAlgorithmImplementation: services.flashAlgorithmService,
    configuration: version.challengesConfiguration,
  });

  const v3CertificationScoring = await scoringConfigurationRepository.getLatestByVersion({
    version,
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

  await _exportCertificationChallengeCapacities({
    certificationCourseId: assessmentSheet.certificationCourseId,
    certificationAssessmentHistory,
    exportCertificationChallengeCapacitiesJobRepository,
  });
}

/**
 * Sends the capacities of the scoring to the data lake, through a job so that
 * the scoring does not wait for the upload. The job is sent once the scoring
 * is saved: the job queue is not in the transaction of the scoring. A failure
 * to send it is logged and does not fail the scoring, whose rerun would score
 * the certification again: the capacities of this scoring are then lost.
 *
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {CertificationAssessmentHistory} params.certificationAssessmentHistory
 * @param {ExportCertificationChallengeCapacitiesJobRepository} params.exportCertificationChallengeCapacitiesJobRepository
 */
async function _exportCertificationChallengeCapacities({
  certificationCourseId,
  certificationAssessmentHistory,
  exportCertificationChallengeCapacitiesJobRepository,
}) {
  try {
    await exportCertificationChallengeCapacitiesJobRepository.performAsync(
      new ExportCertificationChallengeCapacitiesJob({
        certificationCourseId,
        scoredAt: new Date(),
        capacities: certificationAssessmentHistory.capacityHistory.map(
          ({ certificationChallengeId, answerId, capacity }) => ({
            certificationChallengeId,
            answerId: answerId ?? null,
            capacity,
          }),
        ),
      }),
    );
  } catch (error) {
    logger.error(
      { err: error, certificationCourseId },
      'The capacities of the certification scoring could not be sent to the data lake',
    );
  }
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
