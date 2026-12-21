import { VERSION_STATUSES } from '../../../src/certification/configuration/domain/models/Version.js';
import { SCOPES } from '../../../src/certification/shared/domain/models/Scopes.js';
import { PIX_COUNT_BY_LEVEL } from '../../../src/shared/constants.js';
import { databaseBuffer } from '../database-buffer.ts';

/**
 *
 * @param {object} params
 * @param {number} [params.id]
 * @param {string} [params.scope]
 * @param {Date} [params.startDate]
 * @param {Date | null} [params.expirationDate]
 * @param {number} [params.assessmentDuration]
 * @param {Array<object>} [params.globalScoringConfiguration]
 * @param {Array<object>} [params.competencesScoringConfiguration]
 * @param {object} [params.challengesConfiguration]
 * @param {number} [params.minimumAnswersRequiredToValidateACertification]
 * @param {number} [params.externalCalibrationId]
 * @param {number} [params.maxReachableLevel]
 * @param {string} [params.status]
 * @param {string } [params.comments]
 * @returns {{id: number, scope: string, startDate: Date, expirationDate: Date | null, assessmentDuration: number, globalScoringConfiguration: Array<object>, competencesScoringConfiguration: Array<object>, challengesConfiguration: object, minimumAnswersRequiredToValidateACertification: number, externalCalibrationId: number | null, status: string, comments: string | null, maxReachableLevel: number | null, maxReachablePixScore: number | null}}
 */

export function buildCertificationVersion({
  id = databaseBuffer.getNextId(),
  scope = SCOPES.CORE,
  startDate,
  expirationDate,
  assessmentDuration,
  globalScoringConfiguration,
  competencesScoringConfiguration,
  challengesConfiguration = {
    maximumAssessmentLength: 32,
    challengesBetweenSameCompetence: 1,
    limitToOneQuestionPerTube: true,
    enablePassageByAllCompetences: false,
    variationPercent: 0.5,
    defaultCandidateCapacity: -3,
    defaultProbabilityToPickChallenge: 51,
  },
  minimumAnswersRequiredToValidateACertification,
  externalCalibrationId = null,
  maxReachableLevel = null,
  status = VERSION_STATUSES.DRAFT,
  comments = null,
} = {}) {
  const finalMaxReachableLevel =
    maxReachableLevel === null
      ? globalScoringConfiguration?.length
        ? globalScoringConfiguration.length - 1
        : null
      : maxReachableLevel;
  const maxReachablePixScore =
    maxReachableLevel !== null && competencesScoringConfiguration?.length
      ? maxReachableLevel * competencesScoringConfiguration.length * PIX_COUNT_BY_LEVEL - 1
      : null;

  return databaseBuffer.pushInsertable({
    tableName: 'certification_versions',
    values: {
      id,
      scope,
      startDate,
      expirationDate,
      assessmentDuration,
      globalScoringConfiguration: JSON.stringify(globalScoringConfiguration),
      competencesScoringConfiguration: JSON.stringify(competencesScoringConfiguration),
      challengesConfiguration: JSON.stringify(challengesConfiguration),
      minimumAnswersRequiredToValidateACertification,
      externalCalibrationId,
      status,
      comments,
      maxReachableLevel: finalMaxReachableLevel,
      maxReachablePixScore,
    },
  });
}
