import { DomainError } from '../../../shared/domain/errors.js';

export class CertificationCandidateForbiddenDeletionError extends DomainError {
  constructor(message = 'Il est interdit de supprimer un candidat de certification déjà lié à un utilisateur.') {
    super(message);
  }
}

export class SessionStartedDeletionError extends DomainError {
  constructor(message = 'La session a déjà commencé.') {
    super(message);
    this.code = 'SESSION_STARTED_DELETION_ERROR';
  }
}

export class SessionExpiredError extends DomainError {
  constructor(message = 'La session est terminée.') {
    super(message);
    this.code = 'SESSION_EXPIRED_ERROR';
  }
}

export class ForbidenUpdateCandidateError extends DomainError {
  constructor(message = 'Les informations du candidat ne peuvent plus etre modifié') {
    super(message);
    this.code = 'FORBIDDEN_UPDATE_CANDIDATE_ERROR';
  }
}

export class UnknownCountryForStudentEnrolmentError extends DomainError {
  constructor(
    { firstName, lastName },
    message = `L'élève ${firstName} ${lastName} a été inscrit avec un code pays de naissance invalide. Veuillez corriger ses informations sur l'espace PixOrga de l'établissement ou contacter le support Pix`,
  ) {
    super(message);
  }
}

export class CannotEnrollCandidateIndividuallyError extends DomainError {
  constructor(message = "La session a été finalisée ou a expiré, l'ajout de candidat n'est plus possible.") {
    super(message);
    this.code = 'INDIVIDUAL_ENROL_NOT_ALLOWED';
  }
}

export class CannotEnrollScoCandidateError extends DomainError {
  constructor(message = "La session a été finalisée ou a expiré, l'ajout de candidat n'est plus possible.") {
    super(message);
    this.code = 'SCO_ENROL_NOT_ALLOWED';
  }
}
