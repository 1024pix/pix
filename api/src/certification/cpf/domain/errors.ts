import { DomainError } from '../../../shared/domain/errors.js';

export class InvalidCpfBatchHeaderError extends DomainError {
  constructor(violations: string[]) {
    super(`The CPF batch header is invalid: ${violations.join(' | ')}`);
  }
}
