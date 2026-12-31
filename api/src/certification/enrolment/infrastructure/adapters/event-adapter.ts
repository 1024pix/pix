import * as eventApi from '../../../shared/application/api/event-api.ts';
import { EVENT_NAMES, type EventName } from '../../../shared/domain/constants/event-names.ts';
import type { Framework } from '../../../shared/domain/types.ts';

type Dependencies = { eventApi: Pick<typeof eventApi, 'pushEvents'> };

type Candidate = {
  id: number;
  firstName: string;
  lastName: string;
  birthCity: string | null;
  birthProvinceCode: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  sex: string | null;
  resultRecipientEmail: string | null;
  externalId: string | null;
  birthdate: string;
  extraTimePercentage: number | null;
  createdAt: Date;
  sessionId: number;
  userId: number | null;
  organizationLearnerId: number | null;
  billingMode: string | null;
  prepaymentCode: string | null;
  subscription: Framework;
  accessibilityAdjustmentNeeded: boolean;
  reconciledAt: Date | null;
};

export async function onCandidateEnrolledIndividually({
  candidate,
  dependencies = { eventApi },
}: {
  candidate: Candidate;
  dependencies?: Dependencies;
}): Promise<void> {
  await pushCandidateEvents({ candidates: [candidate], name: EVENT_NAMES.CANDIDATE_ENROLLED_INDIVIDUAL, dependencies });
}

export async function onCandidatesEnrolledWithImportSheet({
  candidates,
  dependencies = { eventApi },
}: {
  candidates: Candidate[];
  dependencies?: Dependencies;
}): Promise<void> {
  await pushCandidateEvents({ candidates, name: EVENT_NAMES.CANDIDATE_ENROLLED_ODS, dependencies });
}

export async function onCandidatesEnrolledWithMassSessionsImport({
  candidates,
  dependencies = { eventApi },
}: {
  candidates: Candidate[];
  dependencies?: Dependencies;
}): Promise<void> {
  await pushCandidateEvents({ candidates, name: EVENT_NAMES.CANDIDATE_ENROLLED_CSV, dependencies });
}

export async function onCandidatesEnrolledSco({
  candidates,
  dependencies = { eventApi },
}: {
  candidates: Candidate[];
  dependencies?: Dependencies;
}): Promise<void> {
  await pushCandidateEvents({ candidates, name: EVENT_NAMES.CANDIDATE_ENROLLED_SCO, dependencies });
}

export async function onCandidateReconciled({
  candidate,
  dependencies = { eventApi },
}: {
  candidate: Candidate & { reconciledAt: Date };
  dependencies?: Dependencies;
}): Promise<void> {
  await dependencies.eventApi.pushEvents({
    events: [
      {
        name: EVENT_NAMES.CANDIDATE_RECONCILED,
        candidateId: candidate.id,
        createdAt: candidate.reconciledAt,
        metadata: { reconciledAt: candidate.reconciledAt, userId: candidate.userId },
      },
    ],
  });
}

async function pushCandidateEvents({
  candidates,
  name,
  dependencies,
}: {
  candidates: Candidate[];
  name: EventName;
  dependencies: Dependencies;
}): Promise<void> {
  const events = candidates.map((candidate) => ({
    name,
    candidateId: candidate.id,
    createdAt: candidate.createdAt,
    metadata: toDTO(candidate),
  }));

  await dependencies.eventApi.pushEvents({ events });
}

function toDTO(candidate: Candidate) {
  return {
    id: candidate.id,
    firstName: candidate.firstName,
    lastName: candidate.lastName,
    birthCity: candidate.birthCity,
    birthProvinceCode: candidate.birthProvinceCode,
    birthCountry: candidate.birthCountry,
    birthPostalCode: candidate.birthPostalCode,
    birthINSEECode: candidate.birthINSEECode,
    sex: candidate.sex,
    resultRecipientEmail: candidate.resultRecipientEmail,
    externalId: candidate.externalId,
    birthdate: candidate.birthdate,
    extraTimePercentage: candidate.extraTimePercentage,
    createdAt: candidate.createdAt,
    sessionId: candidate.sessionId,
    userId: candidate.userId,
    organizationLearnerId: candidate.organizationLearnerId,
    billingMode: candidate.billingMode,
    prepaymentCode: candidate.prepaymentCode,
    subscription: candidate.subscription,
    accessibilityAdjustmentNeeded: candidate.accessibilityAdjustmentNeeded,
    reconciledAt: candidate.reconciledAt,
  };
}
