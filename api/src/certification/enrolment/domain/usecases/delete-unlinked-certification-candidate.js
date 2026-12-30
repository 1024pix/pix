/**
 * @typedef {import('./index.js').CandidateRepository} CandidateRepository
 * @typedef {import('./index.js').SessionAuthorizationAdapter} SessionAuthorizationAdapter
 */

import { NotFoundError } from '../../../../shared/domain/errors.js';
import { CertificationCandidateForbiddenDeletionError } from '../errors.js';

/**
 * @param {object} params
 * @param {number} params.sessionId - the session the user has access to
 * @param {number} params.candidateId
 * @param {CandidateRepository} params.candidateRepository
 * @param {SessionAuthorizationAdapter} params.sessionAuthorizationAdapter
 */
export async function deleteUnlinkedCertificationCandidate({
  sessionId,
  candidateId,
  candidateRepository,
  sessionAuthorizationAdapter,
}) {
  const candidate = await candidateRepository.get({ certificationCandidateId: candidateId });

  if (!candidate || candidate.sessionId !== sessionId) {
    throw new NotFoundError();
  }

  if (candidate.isReconciled()) {
    throw new CertificationCandidateForbiddenDeletionError();
  }

  const sessionAuthorization = await sessionAuthorizationAdapter.find({ sessionId });

  if (!sessionAuthorization) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }

  if (!sessionAuthorization.canDeleteEnrolledCandidate) {
    throw new CertificationCandidateForbiddenDeletionError("Il n'est plus possible de supprimer le candidat");
  }

  return candidateRepository.remove({ id: candidateId });
}
