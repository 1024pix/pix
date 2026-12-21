/**
 * @typedef {import("./index.js").CandidateRepository} CandidateRepository
 * @typedef {import("./index.js").SessionAuthorizationAdapter} SessionAuthorizationAdapter
 */
import { Candidate } from '../models/Candidate.js';
import { EnrolledCandidate } from '../read-models/EnrolledCandidate.ts';

/**
 * @function
 * @param {object} params
 * @param {number} params.sessionId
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
