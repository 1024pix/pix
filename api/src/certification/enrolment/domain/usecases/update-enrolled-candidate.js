/**
 * @typedef {import('./index.js').CandidateRepository} CandidateRepository
 */

import { CandidateAlreadyLinkedToUserError, NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationCandidateNotFoundError } from '../../../shared/domain/errors.js';
import { ForbidenUpdateCandidateError } from '../errors.js';

/**
 * @param {object} params
 * @param {Candidate} params.candidate
 * @param {CandidateRepository} params.candidateRepository
 */
export async function updateEnrolledCandidate({ candidate, candidateRepository, sessionAuthorizationAdapter }) {
  const existingCandidate = await candidateRepository.get({ certificationCandidateId: candidate.id });

  if (!existingCandidate) {
    throw new CertificationCandidateNotFoundError();
  }

  if (existingCandidate.isReconciled() || candidate.isReconciled()) {
    throw new CandidateAlreadyLinkedToUserError();
  }

  const sessionAuthorization = await sessionAuthorizationAdapter.find({ sessionId: candidate.sessionId });

  if (!sessionAuthorization) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  if (!sessionAuthorization.canUpdateEnrolledCandidate) {
    throw new ForbidenUpdateCandidateError("Il n'est plus possible de modifier les informations du candidat");
  }

  existingCandidate.update(candidate);

  return candidateRepository.update(existingCandidate);
}
