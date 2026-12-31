import * as eventApi from '../../../shared/application/api/event-api.ts';
import { EVENT_NAMES, type EventName } from '../../../shared/domain/constants/event-names.ts';

type Dependencies = { eventApi: Pick<typeof eventApi, 'pushEvents'> };

export async function onCandidateAuthorizedToStart({
  candidateId,
  authorizedToStartAt,
  dependencies = { eventApi },
}: {
  candidateId: number;
  authorizedToStartAt: Date;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: authorizedToStartAt,
    name: EVENT_NAMES.CANDIDATE_AUTHORIZED_TO_START,
    dependencies,
  });
}

export async function onCandidateAuthorizedToResume({
  candidateId,
  authorizedToStartAt,
  dependencies = { eventApi },
}: {
  candidateId: number;
  authorizedToStartAt: Date;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: authorizedToStartAt,
    name: EVENT_NAMES.CANDIDATE_AUTHORIZED_TO_RESUME,
    dependencies,
  });
}

export async function onCandidateUnauthorizedToStart({
  candidateId,
  dependencies = { eventApi },
}: {
  candidateId: number;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: new Date(),
    name: EVENT_NAMES.CANDIDATE_UNAUTHORIZED_TO_START,
    dependencies,
  });
}

export async function onCertificationCancelled({
  candidateId,
  juryId,
  dependencies = { eventApi },
}: {
  candidateId: number;
  juryId: number;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: new Date(),
    name: EVENT_NAMES.CERTIFICATION_CANCELLED,
    metadata: { juryId },
    dependencies,
  });
}

export async function onCertificationUncancelled({
  candidateId,
  juryId,
  dependencies = { eventApi },
}: {
  candidateId: number;
  juryId: number;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: new Date(),
    name: EVENT_NAMES.CERTIFICATION_UNCANCELLED,
    metadata: { juryId },
    dependencies,
  });
}

export async function onCertificationRejected({
  candidateId,
  juryId,
  dependencies = { eventApi },
}: {
  candidateId: number;
  juryId: number;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: new Date(),
    name: EVENT_NAMES.CERTIFICATION_REJECTED,
    metadata: { juryId },
    dependencies,
  });
}

export async function onCertificationUnrejected({
  candidateId,
  juryId,
  dependencies = { eventApi },
}: {
  candidateId: number;
  juryId: number;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushEvent({
    candidateId,
    createdAt: new Date(),
    name: EVENT_NAMES.CERTIFICATION_UNREJECTED,
    metadata: { juryId },
    dependencies,
  });
}

async function pushEvent({
  candidateId,
  createdAt,
  name,
  metadata = null,
  dependencies,
}: {
  candidateId: number;
  createdAt: Date;
  name: EventName;
  metadata?: object | null;
  dependencies: Dependencies;
}): Promise<void> {
  await dependencies.eventApi.pushEvents({ events: [{ name, candidateId, createdAt, metadata }] });
}
