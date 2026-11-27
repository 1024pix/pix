/**
 * @typedef {import('./index.js').CandidateRepository} CandidateRepository
 */

import { CandidateAlreadyLinkedToUserError } from '../../../../shared/domain/errors.js';
import { CertificationCandidateNotFoundError } from '../../../shared/domain/errors.js';

/**
 * @param {object} params
 * @param {Candidate} params.candidate
 * @param {CandidateRepository} params.candidateRepository
 */
export async function updateEnrolledCandidate({ candidate, candidateRepository }) {
  const existingCandidate = await candidateRepository.get({ certificationCandidateId: candidate.id });

  if (!existingCandidate) {
    throw new CertificationCandidateNotFoundError();
  }

  if (existingCandidate.isReconciled() || candidate.isReconciled()) {
    throw new CandidateAlreadyLinkedToUserError();
  }

  existingCandidate.update(candidate);

  return candidateRepository.update(existingCandidate);
}
