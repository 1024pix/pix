type SupervisedCandidateRepository = {
  authorizeToStart: (candidateId: number) => Promise<Date>;
};

type EventAdapter = {
  onCandidateAuthorizedToResume: (params: { candidateId: number; authorizedToStartAt: Date }) => Promise<void>;
};

export async function authorizeCandidateToResume({
  candidateId,
  supervisedCandidateRepository,
  eventAdapter,
}: {
  candidateId: number;
  supervisedCandidateRepository: SupervisedCandidateRepository;
  eventAdapter: EventAdapter;
}): Promise<void> {
  const authorizedToStartAt = await supervisedCandidateRepository.authorizeToStart(candidateId);

  await eventAdapter.onCandidateAuthorizedToResume({ candidateId, authorizedToStartAt });
}
