import type { SessionStatus } from '../../../shared/domain/value-objects/SessionStatus.ts';
import * as sessionAuthorizationInfoRepository from '../../infrastructure/repositories/session-authorization-info-repository.js';

export type SessionAuthorizationDTO = {
  id: number;
  sessionStatus: SessionStatus;
  scoIsManagingStudentsOrganizationId: number | null;
  certificationCenterId: number;
  certificationCenterArchived: boolean;
};

export type SessionAuthorizationApi = {
  findBySessionId: (params: { sessionId: number }) => Promise<SessionAuthorizationDTO | null>;
};

type SessionAuthorizationInfoRepository = {
  findBySessionId: ({ sessionId }: { sessionId: number }) => Promise<SessionAuthorizationDTO | null>;
};
type Dependencies = {
  sessionAuthorizationInfoRepository: SessionAuthorizationInfoRepository;
};

export async function findBySessionId({
  sessionId,
  dependencies = { sessionAuthorizationInfoRepository },
}: {
  sessionId: number;
  dependencies?: Dependencies;
}): Promise<SessionAuthorizationDTO | null> {
  const sessionAuthorizationInfo = await dependencies.sessionAuthorizationInfoRepository.findBySessionId({
    sessionId,
  });
  if (!sessionAuthorizationInfo) {
    return null;
  }

  return {
    id: sessionAuthorizationInfo.id,
    sessionStatus: sessionAuthorizationInfo.sessionStatus,
    scoIsManagingStudentsOrganizationId: sessionAuthorizationInfo.scoIsManagingStudentsOrganizationId,
    certificationCenterId: sessionAuthorizationInfo.certificationCenterId,
    certificationCenterArchived: sessionAuthorizationInfo.certificationCenterArchived,
  };
}

// Compile-time check that this module implements its published interface.
({ findBySessionId }) satisfies SessionAuthorizationApi;
