import Joi from 'joi';

import { FlashAssessmentAlgorithmConfiguration } from '../../../../irt-engine/domain/models/FlashAssessmentAlgorithmConfiguration.ts';
import { PIX_COUNT_BY_LEVEL } from '../../../../shared/constants.js';
import { EntityValidationError } from '../../../../shared/domain/errors.js';
import {
  DEFAULT_MINIMUM_ANSWERS_REQUIRED_TO_VALIDATE_A_CERTIFICATION,
  DEFAULT_PROBABILITY_TO_PICK_CHALLENGE,
  DEFAULT_SESSION_DURATION_MINUTES,
} from '../../../shared/domain/constants.js';
import { SCOPES } from '../../../shared/domain/models/Scopes.js';
import { VersionNotDraftError } from '../errors.js';

export const VERSION_STATUSES = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  ARCHIVED: 'archived',
};

export class Version {
  static #schema = Joi.object({
    id: Joi.number().allow(null).optional(),
    scope: Joi.string()
      .required()
      .valid(...Object.values(SCOPES)),
    startDate: Joi.date().allow(null).optional(),
    expirationDate: Joi.date().allow(null).optional(),
    assessmentDuration: Joi.number().required(),
    minimumAnswersRequiredToValidateACertification: Joi.number().required(),
    maxReachableLevel: Joi.number().allow(null).optional(),
    maxReachablePixScore: Joi.number().allow(null).optional(),
    globalScoringConfiguration: Joi.array()
      .items(
        Joi.object({
          bounds: Joi.object({
            min: Joi.number().required(),
            max: Joi.number().required(),
          }).custom((value, helpers) => {
            if (value.max <= value.min) return helpers.error('any.invalid');
            return value;
          }),
          meshLevel: Joi.number().required(),
        }).optional(),
      )
      .min(0),
    competencesScoringConfiguration: Joi.array().allow(null).optional(),
    challengesConfiguration: Joi.object().instance(FlashAssessmentAlgorithmConfiguration).required(),
    comments: Joi.string().allow(null).optional(),
    externalCalibrationId: Joi.number().allow(null).optional(),
    status: Joi.string()
      .required()
      .valid(...Object.values(VERSION_STATUSES)),
    tubeIds: Joi.array().min(1).unique().required(),
  });

  /**
   * @param {object} params
   * @param {number} [params.id] - version identifier (optional for new versions)
   * @param {SCOPES} params.scope - Certification scope (CORE, DROIT, etc.)
   * @param {Date} params.startDate - When this version becomes active
   * @param {Date|null} [params.expirationDate] - When this version expires (null if current)
   * @param {number} params.assessmentDuration - Assessment duration in minutes
   * @param {number} params.minimumAnswersRequiredToValidateACertification
   * @param {number} params.externalCalibrationId
   * @param {string} params.comments
   * @param {Array<string>} params.tubeIds
   * @param {VERSION_STATUSES.DRAFT | VERSION_STATUSES.ACTIVE | VERSION_STATUSES.ARCHIVED} params.status
   * @param {Array<object>} [params.globalScoringConfiguration] - Global scoring configuration
   * @param {Array<object>} [params.competencesScoringConfiguration] - Competences scoring configuration
   * @param {number} params.maxReachableLevel
   * @param {number} params.maxReachablePixScore
   * @param {FlashAssessmentAlgorithmConfiguration} params.challengesConfiguration - Challenges configuration
   */
  constructor({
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
    comments,
    status,
    tubeIds,
  }) {
    this.id = id;
    this.scope = scope;
    this.startDate = startDate;
    this.expirationDate = expirationDate;
    this.assessmentDuration = assessmentDuration;
    this.maxReachableLevel = maxReachableLevel;
    this.maxReachablePixScore = maxReachablePixScore;
    this.minimumAnswersRequiredToValidateACertification = minimumAnswersRequiredToValidateACertification;
    this.globalScoringConfiguration = globalScoringConfiguration;
    this.competencesScoringConfiguration = competencesScoringConfiguration;
    this.challengesConfiguration = challengesConfiguration;
    this.comments = comments === '' ? null : comments;
    this.status = status;
    this.tubeIds = tubeIds;
    this.externalCalibrationId = externalCalibrationId;
  }

  validate() {
    const { error } = Version.#schema.validate(this, { allowUnknown: false });
    if (error) {
      throw EntityValidationError.fromJoiErrors(error.details);
    }
  }

  update({
    startDate,
    assessmentDuration,
    minimumAnswersRequiredForValidation,
    maximumAssessmentLength,
    challengesBetweenSameCompetence,
    defaultProbabilityToPickChallenge,
    variationPercent,
    defaultCandidateCapacity,
    limitToOneQuestionPerTube,
    enablePassageByAllCompetences,
    externalCalibrationId,
  }) {
    if (!this.isDraft) {
      throw new VersionNotDraftError();
    }
    this.startDate = startDate;
    this.assessmentDuration = assessmentDuration;
    this.minimumAnswersRequiredToValidateACertification = minimumAnswersRequiredForValidation;
    this.challengesConfiguration = new FlashAssessmentAlgorithmConfiguration({
      maximumAssessmentLength,
      challengesBetweenSameCompetence,
      defaultProbabilityToPickChallenge,
      variationPercent,
      defaultCandidateCapacity,
      limitToOneQuestionPerTube,
      enablePassageByAllCompetences,
    });
    this.externalCalibrationId = externalCalibrationId;
    this.validate();
  }

  get isDraft() {
    return this.status === VERSION_STATUSES.DRAFT;
  }

  get isActive() {
    return this.status === VERSION_STATUSES.ACTIVE;
  }

  get canRemove() {
    return this.status === VERSION_STATUSES.DRAFT;
  }

  activate(activationDate) {
    if (!this.isDraft) throw new VersionNotDraftError();
    this.status = VERSION_STATUSES.ACTIVE;
    this.startDate = activationDate;
    this.expirationDate = null;
  }

  archive(archivingDate) {
    this.status = VERSION_STATUSES.ARCHIVED;
    this.expirationDate = archivingDate;
  }

  static buildDraftFromActiveVersion({ scope, version, tubeIds }) {
    const draftVersion = new Version({
      id: null,
      scope: version?.scope ?? scope,
      startDate: null,
      expirationDate: null,
      assessmentDuration: version?.assessmentDuration ?? DEFAULT_SESSION_DURATION_MINUTES,
      minimumAnswersRequiredToValidateACertification:
        version?.minimumAnswersRequiredToValidateACertification ??
        DEFAULT_MINIMUM_ANSWERS_REQUIRED_TO_VALIDATE_A_CERTIFICATION,
      challengesConfiguration: new FlashAssessmentAlgorithmConfiguration({
        challengesBetweenSameCompetence: version?.challengesConfiguration?.challengesBetweenSameCompetence ?? 0,
        maximumAssessmentLength: version?.challengesConfiguration?.maximumAssessmentLength ?? 32,
        variationPercent: version?.challengesConfiguration?.variationPercent ?? 1,
        defaultCandidateCapacity: version?.challengesConfiguration?.defaultCandidateCapacity ?? 0,
        defaultProbabilityToPickChallenge:
          version?.challengesConfiguration?.defaultProbabilityToPickChallenge ?? DEFAULT_PROBABILITY_TO_PICK_CHALLENGE,
        limitToOneQuestionPerTube: version?.challengesConfiguration?.limitToOneQuestionPerTube ?? true,
        enablePassageByAllCompetences: version?.challengesConfiguration?.enablePassageByAllCompetences ?? true,
      }),
      globalScoringConfiguration: [],
      competencesScoringConfiguration: [],
      maxReachableLevel: null,
      maxReachablePixScore: null,
      status: VERSION_STATUSES.DRAFT,
      externalCalibrationId: null,
      comments: null,
      tubeIds,
    });
    draftVersion.validate();

    return draftVersion;
  }

  setScoringConfiguration(globalScoringConfiguration, competencesScoringConfiguration) {
    this.globalScoringConfiguration = globalScoringConfiguration;
    this.competencesScoringConfiguration = competencesScoringConfiguration;
    this.maxReachableLevel = globalScoringConfiguration?.length ? globalScoringConfiguration.length - 1 : null;
    this.maxReachablePixScore =
      globalScoringConfiguration?.length && competencesScoringConfiguration?.length
        ? (globalScoringConfiguration.length - 1) * competencesScoringConfiguration.length * PIX_COUNT_BY_LEVEL - 1
        : null;
  }
}
