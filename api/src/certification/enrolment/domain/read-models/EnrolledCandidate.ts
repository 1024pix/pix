import { Candidate } from '../models/Candidate.js';
import { type SessionAuthorization } from '../models/SessionAuthorization.js';

type CandidateProps = ConstructorParameters<typeof Candidate>[0];

type EnrolledCandidateProps = CandidateProps & {
  canBeUpdated?: boolean;
  canBeDeleted?: boolean;
};

export class EnrolledCandidate extends Candidate {
  readonly canBeUpdated: boolean;
  readonly canBeDeleted: boolean;

  constructor({ canBeUpdated = false, canBeDeleted = false, ...candidate }: EnrolledCandidateProps) {
    super(candidate);
    this.canBeUpdated = canBeUpdated;
    this.canBeDeleted = canBeDeleted;
  }

  static fromCandidate({
    candidate,
    sessionAuthorization,
  }: {
    candidate: Candidate;
    sessionAuthorization: SessionAuthorization | null;
  }): EnrolledCandidate {
    return new EnrolledCandidate({
      ...candidate,
      canBeUpdated: Boolean(sessionAuthorization?.canUpdateCandidate(candidate)),
      canBeDeleted: Boolean(sessionAuthorization?.canDeleteCandidate(candidate)),
    });
  }
}
