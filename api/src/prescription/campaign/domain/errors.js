import { DomainError } from '../../../shared/domain/errors.js';

class UnknownCampaignId extends DomainError {
  constructor(message = 'Campaign id does not exists') {
    super(message);
    this.code = 'UNKNOWN_CAMPAIGN_ID';
  }
}
class SwapCampaignMismatchOrganizationError extends DomainError {
  constructor(message = 'Campaigns must be in the same organization') {
    super(message);
    this.code = 'ORGANIZATION_MISMATCH';
  }
}

class CampaignUniqueCodeError extends DomainError {
  constructor(message = "Campaign's code must be unique") {
    super(message);
    this.code = 'CAMPAIGN_CODE_NOT_UNIQUE';
  }
}

class IsForAbsoluteNoviceUpdateError extends DomainError {
  constructor(message = 'Update isForAbsoluteNovice campaign unauthorized') {
    super(message);
    this.code = 'IS_FOR_ABSOLUTE_NOVICE_UPDATE_FORBIDDEN';
  }
}

class MultipleSendingsUpdateError extends DomainError {
  constructor(message = 'Update multipleSending campaign unauthorized, has already participations') {
    super(message);
    this.code = 'CANT_UPDATE_ATTRIBUTE_WHEN_CAMPAIGN_HAS_PARTICIPATIONS';
  }
}
class CampaignCodeFormatError extends DomainError {
  constructor(message = "Campaign's should contains invalid char. Only uppercase alphanumeric char are allowed ") {
    super(message);
    this.code = 'CAMPAIGN_CODE_BAD_FORMAT';
  }
}

class UpdateDeletedCampaignError extends DomainError {
  constructor(message = 'Update deleted campaign not allowed') {
    super(message);
  }
}

class DeletedCampaignError extends DomainError {
  constructor(message = 'Cette campagne est déjà supprimée.') {
    super(message);
  }
}

class CampaignParticipationDoesNotBelongToUser extends DomainError {
  constructor(message = "La participation n'est pas liée à l'utilisateur") {
    super(message);
  }
}

class OrganizationNotAuthorizedMultipleSendingAssessmentToCreateCampaignError extends DomainError {
  constructor(organizationId) {
    const message = `L'organisation ${organizationId}, n'est pas autorisée à créer une campagne d'évaluation à envoi multiple.`;
    super(message);
  }
}

class OrganizationNotAuthorizedToCreateCampaignError extends DomainError {
  constructor(organizationId, type) {
    const message = `L'organisation ${organizationId}, n'est pas autorisée à créer une campagne de type ${type}.`;
    super(message);
  }
}

class UserNotAuthorizedToCreateCampaignError extends DomainError {
  constructor(message = "Cet utilisateur n'est pas autorisé à créer une campagne.") {
    super(message);
  }
}

class CampaignTypeError extends DomainError {
  constructor(campaignType) {
    const message = `Le type de campagne ${campaignType} n'est pas supporté.`;
    super(message);
  }
}

class CampaignBelongsToCombinedCourseError extends DomainError {
  constructor() {
    super(
      'This campaign belongs to a combined course. Some operations are blocked',
      'CAMPAIGN_BELONGS_TO_COMBINED_COURSE',
    );
  }
}

export {
  CampaignBelongsToCombinedCourseError,
  CampaignCodeFormatError,
  CampaignParticipationDoesNotBelongToUser,
  CampaignTypeError,
  CampaignUniqueCodeError,
  DeletedCampaignError,
  IsForAbsoluteNoviceUpdateError,
  MultipleSendingsUpdateError,
  OrganizationNotAuthorizedMultipleSendingAssessmentToCreateCampaignError,
  OrganizationNotAuthorizedToCreateCampaignError,
  SwapCampaignMismatchOrganizationError,
  UnknownCampaignId,
  UpdateDeletedCampaignError,
  UserNotAuthorizedToCreateCampaignError,
};
