import type {
  SessionAuthorizationApi,
  SessionAuthorizationDTO,
} from '../../../../src/certification/session-management/application/api/session-authorization-api.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';

type SessionStatusValue = (typeof SESSION_STATUSES)[keyof typeof SESSION_STATUSES];

type GivenSession = {
  status: SessionStatusValue;
  isCertificationCenterArchived: boolean;
  isCertificationCenterRelatedToScoManagingStudentsOrga: boolean;
};
type GivenSessionResult = {
  sessionId: number;
  certificationCenterId: number;
  organizationId: number | null;
};
type SessionAuthorizationApiFake = SessionAuthorizationApi & {
  given: { session: (givenSessionArgs: GivenSession) => GivenSessionResult };
};

export function getFake() {
  const sessionAuthorizationDTOs: Map<number, SessionAuthorizationDTO> = new Map();
  let lastId = 1000;
  function nextId() {
    return ++lastId;
  }
  return {
    given: {
      session: (givenSessionArgs: GivenSession) => givenSession(nextId, sessionAuthorizationDTOs, givenSessionArgs),
    },
    findBySessionId: ({ sessionId }: { sessionId: number }) => findBySessionId({ sessionAuthorizationDTOs, sessionId }),
  } satisfies SessionAuthorizationApiFake;
}

function findBySessionId({
  sessionAuthorizationDTOs,
  sessionId,
}: {
  sessionAuthorizationDTOs: Map<number, SessionAuthorizationDTO>;
  sessionId: number;
}): Promise<SessionAuthorizationDTO | null> {
  const sessionAuthorizationDTO = sessionAuthorizationDTOs.get(sessionId);
  return Promise.resolve(sessionAuthorizationDTO ? { ...sessionAuthorizationDTO } : null);
}

function givenSession(
  nextId: () => number,
  sessionAuthorizationDTOs: Map<number, SessionAuthorizationDTO>,
  givenSessionArgs: GivenSession,
): GivenSessionResult {
  const sessionId = nextId();
  const sessionStatus = new SessionStatus({ status: givenSessionArgs.status });
  const certificationCenterId = nextId();
  const certificationCenterArchived = givenSessionArgs.isCertificationCenterArchived;
  const scoIsManagingStudentsOrganizationId = givenSessionArgs.isCertificationCenterRelatedToScoManagingStudentsOrga
    ? nextId()
    : null;
  sessionAuthorizationDTOs.set(sessionId, {
    id: sessionId,
    sessionStatus,
    certificationCenterId,
    certificationCenterArchived,
    scoIsManagingStudentsOrganizationId,
  });
  return {
    sessionId,
    certificationCenterId,
    organizationId: scoIsManagingStudentsOrganizationId,
  };
}
