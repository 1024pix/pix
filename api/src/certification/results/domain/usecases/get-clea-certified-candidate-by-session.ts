import { NotFoundError } from '../../../../shared/domain/errors.js';
import { type SessionAuthorization } from '../models/SessionAuthorization.js';
import { type CleaCertifiedCandidate } from '../read-models/CleaCertifiedCandidate.ts';
import { type SessionForResultsSharing } from '../read-models/SessionForResultsSharing.ts';

type SessionAuthorizationAdapter = {
  find: (params: { sessionId: number }) => Promise<SessionAuthorization | null>;
};

type CleaCertifiedCandidateRepository = {
  findBySessionId: (params: { sessionId: number }) => Promise<CleaCertifiedCandidate[]>;
};

type SessionForResultsSharingRepository = {
  get: (sessionId: number) => Promise<SessionForResultsSharing | null>;
};

export async function getCleaCertifiedCandidateBySession({
  sessionId,
  sessionAuthorizationAdapter,
  cleaCertifiedCandidateRepository,
  sessionForResultsSharingRepository,
}: {
  sessionId: number;
  sessionAuthorizationAdapter: SessionAuthorizationAdapter;
  cleaCertifiedCandidateRepository: CleaCertifiedCandidateRepository;
  sessionForResultsSharingRepository: SessionForResultsSharingRepository;
}): Promise<{
  session: SessionForResultsSharing;
  cleaCertifiedCandidateData: CleaCertifiedCandidate[];
}> {
  const sessionAuthorization = await sessionAuthorizationAdapter.find({ sessionId });
  if (!sessionAuthorization || !sessionAuthorization.canRetrieveResults) {
    throw new NotFoundError();
  }

  const cleaCertifiedCandidateData = await cleaCertifiedCandidateRepository.findBySessionId({ sessionId });
  const session = await sessionForResultsSharingRepository.get(sessionId);
  if (!session) {
    throw new NotFoundError();
  }

  return { session, cleaCertifiedCandidateData };
}
