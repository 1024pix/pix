import { DomainError } from '../../shared/domain/errors.js';

class UnableToAttachChildOrganizationToParentOrganizationError extends DomainError {
  constructor({
    code = 'UNABLE_TO_ATTACH_CHILD_ORGANIZATION_TO_PARENT_ORGANIZATION',
    message = 'Unable to attach child organization to parent organization',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class AdministrationTeamNotFound extends DomainError {
  constructor({ code = 'ADMINISTRATION_TEAM_NOT_FOUND', message = 'Administration team does not exist', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class ArchiveCertificationCentersInBatchError extends DomainError {
  constructor({ code = 'ARCHIVE_CERTIFICATION_CENTERS_IN_BATCH_ERROR', meta } = {}) {
    super();
    this.code = code;
    this.meta = meta;
  }
}

class ArchiveOrganizationError extends DomainError {
  constructor({ code = 'ARCHIVE_ORGANIZATION_ERROR', message = 'Error during organization archiving', meta } = {}) {
    super(message);
    this.code = code;
    this.message = message;
    this.meta = meta;
  }
}

class ArchiveOrganizationsInBatchError extends DomainError {
  constructor({ meta } = {}) {
    super('Error during organizations batch archiving', 'ARCHIVE_ORGANIZATIONS_IN_BATCH_ERROR');
    this.meta = meta;
  }
}

class CountryNotFoundError extends DomainError {
  constructor({ code = 'COUNTRY_NOT_FOUND', message = 'Country not found', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}
class DpoEmailInvalid extends DomainError {
  constructor({ code = 'DPO_EMAIL_INVALID', message = 'DPO email invalid', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class OrganizationNotFound extends DomainError {
  constructor({ code = 'ORGANIZATION_NOT_FOUND', message = 'Organization does not exist', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class TagNotFoundError extends DomainError {
  constructor(meta) {
    super('Tag does not exist', 'TAG_NOT_FOUND');
    if (meta) this.meta = meta;
  }
}

class OrganizationBatchUpdateError extends DomainError {
  constructor({ code = 'ORGANIZATION_BATCH_UPDATE_ERROR', message = 'Organization batch update failed', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class FeatureNotFound extends DomainError {
  constructor({ code = 'FEATURE_NOT_FOUND', message = 'Feature does not exist', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class FeatureParamsNotProcessable extends DomainError {
  constructor({ code = 'FEATURE_PARAMS_NOT_PROCESSABLE', message = 'Feature params are not processable', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class PlacesAndCreditsAreExclusive extends DomainError {
  constructor({
    code = 'PLACES_AND_CREDITS_ARE_EXCLUSIVE',
    message = 'An Organization can not have Credits or Places management enabled at the same time',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class CreditsLotStartsBeforePlacesContractEnd extends DomainError {
  constructor({
    code = 'CREDITS_LOT_STARTS_BEFORE_PLACES_CONTRACT_END',
    message = 'A credits lot can not start before the end of the places contract',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class PlacesLotExtendsPlacesContractEnd extends DomainError {
  constructor({
    code = 'PLACES_LOT_EXTENDS_PLACES_CONTRACT_END',
    message = 'A places lot can not expire after the end of the places contract',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class OrganizationLearnerTypeNotFound extends DomainError {
  constructor({
    code = 'ORGANIZATION_LEARNER_TYPE_NOT_FOUND',
    message = 'Organization learner type does not exist',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class UnableToDetachParentOrganizationFromChildOrganization extends DomainError {
  constructor({
    code = 'UNABLE_TO_DETACH_PARENT_ORGANIZATION_FROM_CHILD_ORGANIZATION',
    message = 'Unable to detach parent organization from child organization',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class NetworkAlreadyExistError extends DomainError {
  constructor({ code = 'NETWORK_ALREADY_EXISTS', message = 'Network already exists', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class ParentOrganizationNotInNetworkError extends DomainError {
  constructor({
    code = 'PARENT_ORGANIZATION_NOT_IN_NETWORK',
    message = 'Parent organization not in network',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class StructureCategoryNotFound extends DomainError {
  constructor({ code = 'STRUCTURE_CATEGORY_NOT_FOUND', message = 'Structure category does not exist', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class StructureNotFoundError extends DomainError {
  constructor({ code = 'STRUCTURE_NOT_FOUND', message = 'Structure not found', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class NoCreditAvailableError extends DomainError {
  constructor({ code = 'NO_CREDIT_AVAILABLE', message = 'No credit available for this organization', meta } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class UnableToAttachCertificationCenterToOrganization extends DomainError {
  constructor({
    code = 'UNABLE_TO_ATTACH_CERTIFICATION_CENTER_TO_ORGANIZATION',
    message = 'Unable to attach certification center to organization',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }
}

class OrganizationBatchCreationError extends DomainError {
  constructor({
    code = 'ORGANIZATION_BATCH_CREATION_ERROR',
    message = 'Organization batch creation validation failed.',
    meta,
  } = {}) {
    super(message);
    this.code = code;
    this.meta = meta;
  }

  static fromJoiErrors(joiErrors, currentLine) {
    const invalidAttributes = joiErrors.map((error) => {
      return { attribute: error.context.key, message: error.message };
    });
    return new OrganizationBatchCreationError({
      code: 'VALIDATION_ERROR',
      meta: { invalidAttributes, currentLine },
    });
  }
}

export {
  AdministrationTeamNotFound,
  ArchiveCertificationCentersInBatchError,
  ArchiveOrganizationError,
  ArchiveOrganizationsInBatchError,
  CountryNotFoundError,
  CreditsLotStartsBeforePlacesContractEnd,
  DpoEmailInvalid,
  FeatureNotFound,
  FeatureParamsNotProcessable,
  NetworkAlreadyExistError,
  NoCreditAvailableError,
  OrganizationBatchCreationError,
  OrganizationBatchUpdateError,
  OrganizationLearnerTypeNotFound,
  OrganizationNotFound,
  ParentOrganizationNotInNetworkError,
  PlacesAndCreditsAreExclusive,
  PlacesLotExtendsPlacesContractEnd,
  StructureCategoryNotFound,
  StructureNotFoundError,
  TagNotFoundError,
  UnableToAttachCertificationCenterToOrganization,
  UnableToAttachChildOrganizationToParentOrganizationError,
  UnableToDetachParentOrganizationFromChildOrganization,
};
