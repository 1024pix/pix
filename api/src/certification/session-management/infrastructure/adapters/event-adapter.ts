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
  await pushEvent({ candidateId, authorizedToStartAt, name: EVENT_NAMES.CANDIDATE_AUTHORIZED_TO_START, dependencies });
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
  await pushEvent({ candidateId, authorizedToStartAt, name: EVENT_NAMES.CANDIDATE_AUTHORIZED_TO_RESUME, dependencies });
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
    authorizedToStartAt: null,
    name: EVENT_NAMES.CANDIDATE_UNAUTHORIZED_TO_START,
    dependencies,
  });
}

async function pushEvent({
  candidateId,
  authorizedToStartAt,
  name,
  dependencies,
}: {
  candidateId: number;
  authorizedToStartAt: Date | null;
  name: EventName;
  dependencies: Dependencies;
}): Promise<void> {
  await dependencies.eventApi.pushEvents({
    events: [
      {
        name,
        candidateId,
        createdAt: new Date(),
        metadata: {
          id: candidateId,
          authorizedToStartAt,
        },
      },
    ],
  });
}
