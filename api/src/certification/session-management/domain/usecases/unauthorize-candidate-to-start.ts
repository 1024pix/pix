type SupervisedCandidateRepository = {
  unauthorizeToStart: (candidateId: number) => Promise<void>;
};

type EventAdapter = {
  onCandidateUnauthorizedToStart: (params: { candidateId: number }) => Promise<void>;
};

export async function unauthorizeCandidateToStart({
  candidateId,
  supervisedCandidateRepository,
  eventAdapter,
}: {
  candidateId: number;
  supervisedCandidateRepository: SupervisedCandidateRepository;
  eventAdapter: EventAdapter;
}): Promise<void> {
  await supervisedCandidateRepository.unauthorizeToStart(candidateId);

  await eventAdapter.onCandidateUnauthorizedToStart({ candidateId });
}
