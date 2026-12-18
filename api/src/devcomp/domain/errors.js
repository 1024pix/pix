import { DomainError } from '../../shared/domain/errors.js';

class ModuleDoesNotExistError extends DomainError {
  constructor(message = 'The module does not exist') {
    super(message);
  }
}

class ElementInstantiationError extends DomainError {
  constructor(message = 'The element can not be instantiated due to incoherent data') {
    super(message);
  }
}

class PassageEventInstantiationError extends TypeError {
  constructor(message = 'A passage event cannot be instantiated directly') {
    super(message);
  }
}

class PassageEventWithElementInstantiationError extends TypeError {
  constructor(message = 'A passage element event cannot be instantiated directly') {
    super(message);
  }
}

class PassageEventWithElementAnsweredInstantiationError extends TypeError {
  constructor(message = 'A passage element answered event cannot be instantiated directly') {
    super(message);
  }
}

class PassageDoesNotExistError extends DomainError {
  constructor(message = 'The passage does not exist') {
    super(message);
  }
}

class PassageTerminatedError extends DomainError {
  constructor(message = 'This passage is terminated') {
    super(message);
  }
}

class UserNotAuthorizedToFindTrainings extends DomainError {
  constructor(message = 'This user is not authorized to access the trainings.') {
    super(message);
  }
}

export {
  ElementInstantiationError,
  ModuleDoesNotExistError,
  PassageDoesNotExistError,
  PassageEventInstantiationError,
  PassageEventWithElementAnsweredInstantiationError,
  PassageEventWithElementInstantiationError,
  PassageTerminatedError,
  UserNotAuthorizedToFindTrainings,
};
