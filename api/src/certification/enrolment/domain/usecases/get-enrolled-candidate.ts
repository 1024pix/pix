import { CertificationCandidateNotFoundError } from '../../../shared/domain/errors.js';
import type { Candidate } from '../models/Candidate.js';

type CandidateRepository = {
  get: (params: { certificationCandidateId: number }) => Promise<Candidate | null>;
};

export async function getEnrolledCandidate({
  sessionId,
  certificationCandidateId,
  candidateRepository,
}: {
  sessionId: number;
  certificationCandidateId: number;
  candidateRepository: CandidateRepository;
}): Promise<Candidate> {
  const candidate = await candidateRepository.get({ certificationCandidateId });

  if (!candidate || candidate.sessionId !== sessionId) {
    throw new CertificationCandidateNotFoundError();
  }

  return candidate;
}
