// @ts-check
/**
 * @typedef {typeof import("../../../shared/domain/models/Scopes.js").SCOPES} SCOPES
 * @typedef {import("../../../../shared/domain/models/Challenge.js").Challenge} Challenge
 */
import { FlashAssessmentAlgorithmConfiguration } from '../../../../irt-engine/domain/models/FlashAssessmentAlgorithmConfiguration.ts';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { Version, VERSION_STATUSES } from '../../domain/models/Version.js';

/**
 * @returns {Promise<Version[]>}
 */
export async function findAll() {
  const versionsData = await buildBaseQuery();

  return versionsData.map(_toDomain);
}

/**
 * @param {object} params
 * @param {number} params.id
 * @returns {Promise<Version|null>}
 */
export async function getById({ id }) {
  const versionData = await buildBaseQuery().where({ id }).first();

  if (!versionData) {
    return null;
  }

  return _toDomain(versionData);
}

/**
 * @param {number} id
 * @returns {Promise<number|null>}
 */
export async function getCalibrationVersionById(id) {
  const knexConn = DomainTransaction.getConnection();
  const version = await knexConn('certification_versions').select('calibrationVersionId').where({ id }).first();
  return version?.calibrationVersionId ?? null;
}

/**
 * @param {number} id
 * @param {number} calibrationVersionId
 * @returns {Promise<void>}
 */
export async function setCalibrationVersionById(id, calibrationVersionId) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('certification_versions').update({ calibrationVersionId }).where({ id });
}

/**
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function unsetCalibrationVersionById(id) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('certification_versions').update({ calibrationVersionId: null }).where({ id });
}

/**
 * @param {object} params
 * @param {SCOPES} params.scope
 * @returns {Promise<Version[]>}
 */
export async function findAllByScope({ scope }) {
  const dtosVersion = await buildBaseQuery().where({ scope });
  return dtosVersion.map(_toDomain);
}

/**
 * @param {object} params
 * @param {SCOPES} params.scope
 * @returns {Promise<Version|null>}
 */
export async function findActiveByScope({ scope }) {
  const versionData = await buildBaseQuery().where({ scope, status: VERSION_STATUSES.ACTIVE }).first();
  if (!versionData) return null;
  return _toDomain(versionData);
}

/**
 * @param {Version} version
 * @returns {Promise<number>} versionId
 */
export async function create(version) {
  const knexConn = DomainTransaction.getConnection();
  const dataToInsert = _adaptModelToDb(version);

  const [{ id }] = await knexConn('certification_versions').insert(dataToInsert).returning('id');

  await knexConn('certification_versions_tubes').where('version_id', id).del();

  const versionLinkedTubeIds = version.tubeIds.map((tubeId) => ({ tube_id: tubeId, version_id: id }));

  await knexConn.batchInsert('certification_versions_tubes', versionLinkedTubeIds);

  return id;
}

/**
 * @param {Version} version
 */
export async function update(version) {
  const knexConn = DomainTransaction.getConnection();
  const dataToInsert = _adaptModelToDb(version);

  await knexConn('certification_versions').update(dataToInsert).where({ id: version.id });
}

/** @param {number} id */
export async function remove(id) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('certification_versions_tubes').where({ version_id: id }).delete();
  await knexConn('certification_versions').where({ id }).del();
}

/**
 * @param {object} params
 * @param {number} params.id
 * @param {string} params.comments
 */
export async function updateComments({ id, comments }) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn('certification_versions').where({ id }).update({
    comments,
  });
}

function buildBaseQuery() {
  const knexConn = DomainTransaction.getConnection();

  return knexConn('certification_versions')
    .join('certification_versions_tubes', 'certification_versions_tubes.version_id', 'certification_versions.id')
    .select('certification_versions.*', {
      tubeIds: knexConn.raw(`array_agg(certification_versions_tubes.tube_id)`),
    })
    .groupBy('certification_versions.id')
    .orderBy('certification_versions.id');
}

/**
 * @typedef {object} VersionDTO
 * @type {string} scope
 */

/** @param {Version} versionModel */
function _adaptModelToDb(versionModel) {
  return {
    scope: versionModel.scope,
    startDate: versionModel.startDate,
    expirationDate: versionModel.expirationDate,
    assessmentDuration: versionModel.assessmentDuration,
    minimumAnswersRequiredToValidateACertification: versionModel.minimumAnswersRequiredToValidateACertification,
    maxReachableLevel: versionModel.maxReachableLevel,
    maxReachablePixScore: versionModel.maxReachablePixScore,
    comments: versionModel.comments,
    globalScoringConfiguration: versionModel.globalScoringConfiguration
      ? JSON.stringify(versionModel.globalScoringConfiguration)
      : null,
    competencesScoringConfiguration: versionModel.competencesScoringConfiguration
      ? JSON.stringify(versionModel.competencesScoringConfiguration)
      : null,
    challengesConfiguration: JSON.stringify(versionModel.challengesConfiguration),
    status: versionModel.status,
    externalCalibrationId: versionModel.externalCalibrationId ?? null,
  };
}

/**
 * @typedef {ConstructorParameters<typeof Version>[0]} VersionParams
 * @typedef {ConstructorParameters<typeof FlashAssessmentAlgorithmConfiguration>[0]} FlashParams
 */

/**
 * @param {VersionParams & { challengesConfiguration: FlashParams }} versionData
 */
function _toDomain({
  id,
  scope,
  startDate,
  expirationDate,
  assessmentDuration,
  minimumAnswersRequiredToValidateACertification,
  maxReachableLevel,
  maxReachablePixScore,
  globalScoringConfiguration,
  competencesScoringConfiguration,
  challengesConfiguration,
  externalCalibrationId,
  status,
  comments,
  tubeIds,
}) {
  return new Version({
    id,
    scope,
    startDate,
    expirationDate,
    minimumAnswersRequiredToValidateACertification,
    maxReachableLevel,
    maxReachablePixScore,
    assessmentDuration,
    globalScoringConfiguration,
    competencesScoringConfiguration,
    externalCalibrationId,
    status,
    comments,
    tubeIds,
    challengesConfiguration: new FlashAssessmentAlgorithmConfiguration({
      maximumAssessmentLength: challengesConfiguration.maximumAssessmentLength,
      challengesBetweenSameCompetence: challengesConfiguration.challengesBetweenSameCompetence,
      limitToOneQuestionPerTube: challengesConfiguration.limitToOneQuestionPerTube,
      enablePassageByAllCompetences: challengesConfiguration.enablePassageByAllCompetences,
      variationPercent: challengesConfiguration.variationPercent,
      defaultCandidateCapacity: challengesConfiguration.defaultCandidateCapacity,
      defaultProbabilityToPickChallenge: challengesConfiguration.defaultProbabilityToPickChallenge,
    }),
  });
}
