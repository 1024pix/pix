/**
 * @typedef {import('../models/SessionAuthorization.js').SessionAuthorization} SessionAuthorization
 */
import { Candidate } from '../models/Candidate.js';

export class EnrolledCandidate extends Candidate {
  constructor({ canBeUpdated = false, canBeDeleted = false, ...candidate }) {
    super(candidate);
    this.canBeUpdated = canBeUpdated;
    this.canBeDeleted = canBeDeleted;
  }

  /**
   * @param {object} params
   * @param {Candidate} params.candidate
   * @param {SessionAuthorization|null} params.sessionAuthorization
   */
  static fromCandidate({ candidate, sessionAuthorization }) {
    return new EnrolledCandidate({
      ...candidate,
      canBeUpdated: Boolean(sessionAuthorization?.canUpdateCandidate(candidate)),
      canBeDeleted: Boolean(sessionAuthorization?.canDeleteCandidate(candidate)),
    });
  }
}
