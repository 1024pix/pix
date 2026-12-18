/**
 * @typedef {import("./index.js").CandidateRepository} CandidateRepository
 * @typedef {import("./index.js").SessionAuthorizationAdapter} SessionAuthorizationAdapter
 */
import { Candidate } from '../models/Candidate.js';
import { EnrolledCandidate } from '../read-models/EnrolledCandidate.js';

/**
 * @function
 * @param {object} params
 * @param {CandidateRepository} params.candidateRepository
 * @param {SessionAuthorizationAdapter} params.sessionAuthorizationAdapter
 * @returns {Promise<Array<EnrolledCandidate>>}
 */
export async function getEnrolledCandidatesInSession({ sessionId, candidateRepository, sessionAuthorizationAdapter }) {
  const candidates = await candidateRepository.findBySessionId({ sessionId });
  const sessionAuthorization = await sessionAuthorizationAdapter.find({ sessionId });

  return candidates
    .toSorted(Candidate.sortByLastNameAndFirstName)
    .map((candidate) => EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization }));
}
