type SupervisedCandidateRepository = {
  authorizeToStart: (candidateId: number) => Promise<Date>;
};

type EventAdapter = {
  onCandidateAuthorizedToStart: (params: { candidateId: number; authorizedToStartAt: Date }) => Promise<void>;
};

export async function authorizeCandidateToStart({
  candidateId,
  supervisedCandidateRepository,
  eventAdapter,
}: {
  candidateId: number;
  supervisedCandidateRepository: SupervisedCandidateRepository;
  eventAdapter: EventAdapter;
}): Promise<void> {
  const authorizedToStartAt = await supervisedCandidateRepository.authorizeToStart(candidateId);

  await eventAdapter.onCandidateAuthorizedToStart({ candidateId, authorizedToStartAt });
}
