import { ObjectValidationError } from '../../../../shared/domain/errors.js';
import { CampaignTypes } from '../../../shared/domain/constants.ts';
import { ArchivedCampaignError } from '../../../shared/domain/errors.js';
import {
  CampaignCodeFormatError,
  DeletedCampaignError,
  IsForAbsoluteNoviceUpdateError,
  MultipleSendingsUpdateError,
  UpdateDeletedCampaignError,
} from '../errors.js';
import * as campaignUpdateValidator from '../validators/campaign-update-validator.js';

class Campaign {
  constructor({
    id,
    name,
    code,
    title,
    externalIdLabel,
    externalIdType,
    organizationId,
    externalIdHelpImageUrl,
    alternativeTextToExternalIdHelpImage,
    creatorId,
    createdAt,
    targetProfileId,
    customLandingPageText,
    type,
    isForAbsoluteNovice,
    customResultPageText,
    customResultPageButtonText,
    customResultPageButtonUrl,
    multipleSendings,
    assessmentMethod,
    ownerId,
    archivedAt,
    archivedBy,
    deletedAt = null,
    deletedBy = null,
    participationCount,
    recommendationEngine = false,
  } = {}) {
    this.id = id;
    this.isForAbsoluteNovice = isForAbsoluteNovice;
    this.code = code;
    this.externalIdLabel = externalIdLabel;
    this.externalIdType = externalIdType;
    this.name = name;
    this.title = title;
    this.type = type;
    this.externalIdHelpImageUrl = externalIdHelpImageUrl;
    this.alternativeTextToExternalIdHelpImage = alternativeTextToExternalIdHelpImage;
    this.customLandingPageText = customLandingPageText;
    this.customResultPageText = customResultPageText;
    this.customResultPageButtonText = customResultPageButtonText;
    this.customResultPageButtonUrl = customResultPageButtonUrl;
    this.multipleSendings = multipleSendings;
    this.assessmentMethod = assessmentMethod;

    this.ownerId = ownerId;
    this.organizationId = organizationId;
    this.targetProfileId = targetProfileId;
    this.creatorId = creatorId;
    this.createdAt = createdAt;
    this.archivedAt = archivedAt;
    this.archivedBy = archivedBy;
    this.deletedAt = deletedAt;
    this.deletedBy = deletedBy;
    this.hasParticipation = participationCount > 0;
    this.recommendationEngine = recommendationEngine;
  }

  get isAssessment() {
    return this.type === CampaignTypes.ASSESSMENT;
  }

  get isExam() {
    return this.type === CampaignTypes.EXAM;
  }

  get isProfilesCollection() {
    return this.type === CampaignTypes.PROFILES_COLLECTION;
  }

  get isArchived() {
    return Boolean(this.archivedAt);
  }

  get isDeleted() {
    return Boolean(this.deletedAt);
  }
  get isAccessible() {
    return !this.archivedAt && !this.deletedAt;
  }

  delete(userId, { keepPreviousDeletion = false } = {}) {
    if (this.deletedAt && !keepPreviousDeletion) {
      throw new DeletedCampaignError();
    }

    if (!userId) {
      throw new ObjectValidationError('userId Missing');
    }

    if (!this.isDeleted) {
      this.deletedAt = new Date();
      this.deletedBy = userId;
    }

    this.name = '(anonymized)';
    this.title = null;
    this.customLandingPageText = null;
    this.externalIdHelpImageUrl = null;
    this.alternativeTextToExternalIdHelpImage = null;
    this.customResultPageText = null;
    this.customResultPageButtonText = null;
    this.customResultPageButtonUrl = null;
  }

  archive(archivedAt, archivedBy) {
    if (this.deletedAt) {
      throw new UpdateDeletedCampaignError();
    }

    if (this.archivedAt) {
      throw new ArchivedCampaignError();
    }
    if (!archivedAt) {
      throw new ObjectValidationError('ArchivedAt Missing');
    }
    if (!archivedBy) {
      throw new ObjectValidationError('ArchivedBy Missing');
    }

    this.archivedAt = archivedAt;
    this.archivedBy = archivedBy;
  }

  unarchive() {
    if (this.deletedAt) {
      throw new UpdateDeletedCampaignError();
    }
    this.archivedAt = null;
    this.archivedBy = null;
  }

  #validateCode(code) {
    return /^[A-Z0-9]{9}$/.test(code);
  }

  updateFields(fields, isAuthorizedToUpdateIsForAbsoluteNovice) {
    if (this.deletedAt) {
      throw new UpdateDeletedCampaignError();
    }
    if (fields.code !== undefined && fields.code !== this.code && !this.#validateCode(fields.code)) {
      throw new CampaignCodeFormatError();
    }

    if (
      fields.multipleSendings !== undefined &&
      fields.multipleSendings !== this.multipleSendings &&
      this.hasParticipation
    ) {
      throw new MultipleSendingsUpdateError();
    }

    if (
      !isAuthorizedToUpdateIsForAbsoluteNovice &&
      fields.isForAbsoluteNovice !== undefined &&
      fields.isForAbsoluteNovice !== this.isForAbsoluteNovice
    ) {
      throw new IsForAbsoluteNoviceUpdateError();
    }

    Object.entries(fields).forEach((entry) => {
      const [key, value] = entry;

      if (this[key] !== undefined && value !== undefined) {
        this[key] = value;
      }
    });

    campaignUpdateValidator.validate(this);
  }
}

export { Campaign };
