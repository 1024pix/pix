import * as eventApi from '../../../shared/application/api/event-api.ts';
import { EVENT_NAMES, type EventName } from '../../../shared/domain/constants/event-names.ts';
import type { Framework } from '../../../shared/domain/types.ts';

type Dependencies = { eventApi: Pick<typeof eventApi, 'pushEvents'> };

type EnrolledCandidate = { id: number; createdAt: Date; subscription: Framework };
type ReconciledCandidate = { id: number; reconciledAt: Date };

export async function onCandidateEnrolledIndividually({
  candidate,
  dependencies = { eventApi },
}: {
  candidate: EnrolledCandidate;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEnrolmentEvents({ candidates: [candidate], name: EVENT_NAMES.CANDIDATE_ENROLLED_INDIVIDUAL, dependencies });
}

export async function onCandidatesEnrolledWithImportSheet({
  candidates,
  dependencies = { eventApi },
}: {
  candidates: EnrolledCandidate[];
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEnrolmentEvents({ candidates, name: EVENT_NAMES.CANDIDATE_ENROLLED_ODS, dependencies });
}

export async function onCandidatesEnrolledWithMassSessionsImport({
  candidates,
  dependencies = { eventApi },
}: {
  candidates: EnrolledCandidate[];
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEnrolmentEvents({ candidates, name: EVENT_NAMES.CANDIDATE_ENROLLED_CSV, dependencies });
}

export async function onCandidatesEnrolledSco({
  candidates,
  dependencies = { eventApi },
}: {
  candidates: EnrolledCandidate[];
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEnrolmentEvents({ candidates, name: EVENT_NAMES.CANDIDATE_ENROLLED_SCO, dependencies });
}

export async function onCandidateReconciled({
  candidate,
  dependencies = { eventApi },
}: {
  candidate: ReconciledCandidate;
  dependencies?: Dependencies;
}): Promise<void> {
  await dependencies.eventApi.pushEvents({
    events: [
      {
        name: EVENT_NAMES.CANDIDATE_RECONCILED,
        candidateId: candidate.id,
        createdAt: candidate.reconciledAt,
        metadata: null,
      },
    ],
  });
}

async function pushEnrolmentEvents({
  candidates,
  name,
  dependencies,
}: {
  candidates: EnrolledCandidate[];
  name: EventName;
  dependencies: Dependencies;
}): Promise<void> {
  await dependencies.eventApi.pushEvents({
    events: candidates.map((candidate) => ({
      name,
      candidateId: candidate.id,
      createdAt: candidate.createdAt,
      metadata: { subscription: candidate.subscription },
    })),
  });
}
