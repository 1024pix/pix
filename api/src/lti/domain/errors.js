import { DomainError } from '../../shared/domain/errors.js';

export class InvalidLtiPlatformRegistrationError extends DomainError {
  constructor(message = 'LTI platform registration is invalid', { cause } = {}) {
    super(message, 'INVALID_LTI_PLATFORM_REGISTRATION');
    this.cause = cause;
  }
}

export class LtiLineItemsInitializationError extends DomainError {
  constructor(message = 'Could not initialize LTI line items', { cause } = {}) {
    super(message, 'LTI_LINE_ITEMS_INITIALIZATION_ERROR');
    this.cause = cause;
  }
}

export class AlreadyExistingLtiPlatformError extends DomainError {
  constructor(message = 'LTI platform with given issuer already exists', { cause } = {}) {
    super(message, 'ALREADY_EXISTING_LTI_PLATFORM');
    this.cause = cause;
  }
}

export class LtiCampaignNotFoundError extends DomainError {
  constructor(message = 'LTI campaign not found') {
    super(message, 'LTI_CAMPAIGN_NOT_FOUND');
  }
}

export class UnauthorizedLtiOrganizationsError extends DomainError {
  constructor(message = 'All organization external ids are unauthorized for this platform', { cause } = {}) {
    super(message, 'UNAUTHORIZED_LTI_ORGANIZATIONS');
    this.cause = cause;
    this.status = 403;
  }
}

export class LtiScoreSendingError extends DomainError {
  constructor(message = 'Could not send LTI score', { cause } = {}) {
    super(message, 'LTI_SCORE_SENDING_ERROR');
    this.cause = cause;
  }
}
