const EmailingErrorCodes = {
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  INVALID_DOMAIN: 'INVALID_DOMAIN',
  INVALID_EMAIL: 'INVALID_EMAIL',
} as const;

const AttemptStatus = {
  SUCCESS: 'SUCCESS',
  FAILURE: 'FAILURE',
} as const;

type EmailingErrorCode = keyof typeof EmailingErrorCodes;
type AttemptStatus = keyof typeof AttemptStatus;

export class EmailingAttempt {
  static readonly errorCode = EmailingErrorCodes;

  readonly email: string;
  readonly status: AttemptStatus;
  readonly errorCode?: EmailingErrorCode;
  readonly errorMessage?: string;

  constructor(email: string, status: AttemptStatus, errorCode?: EmailingErrorCode, errorMessage?: string) {
    this.email = email;
    this.status = status;
    this.errorCode = errorCode;
    this.errorMessage = errorMessage;
  }

  hasFailed(): boolean {
    return this.status === AttemptStatus.FAILURE;
  }

  hasFailedBecauseDomainWasInvalid(): boolean {
    return this.status === AttemptStatus.FAILURE && this.errorCode === EmailingAttempt.errorCode.INVALID_DOMAIN;
  }

  hasFailedBecauseEmailWasInvalid(): boolean {
    return this.status === AttemptStatus.FAILURE && this.errorCode === EmailingAttempt.errorCode.INVALID_EMAIL;
  }

  hasSucceeded(): boolean {
    return this.status === AttemptStatus.SUCCESS;
  }

  static success(email: string): EmailingAttempt {
    return new EmailingAttempt(email, AttemptStatus.SUCCESS);
  }

  static failure(
    email: string,
    errorCode: EmailingErrorCode = EmailingAttempt.errorCode.PROVIDER_ERROR,
    errorMessage?: string,
  ): EmailingAttempt {
    return new EmailingAttempt(email, AttemptStatus.FAILURE, errorCode, errorMessage);
  }
}
