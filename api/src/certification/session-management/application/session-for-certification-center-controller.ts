import type { Request, ResponseToolkit } from '@hapi/hapi';

import { NotFoundError } from '../../../shared/domain/errors.js';
import { usecases as enrolmentUsecases } from '../../enrolment/domain/usecases/index.js';
import { usecases } from '../domain/usecases/index.js';
import * as sessionForCertificationCenterRepository from '../infrastructure/repositories/session-for-certification-center-repository.ts';
import { serialize } from '../infrastructure/serializers/session-for-certification-center-serializer.ts';

type SessionInfoPayload = {
  data: {
    attributes: {
      address: string;
      room: string;
      date: string;
      time: string;
      examiner: string;
      description?: string | null;
    };
  };
};

type AuthenticatedCredentials = { userId: number };

async function get(request: Request) {
  const sessionId = Number(request.params.sessionId);
  return getSerializedSession(sessionId);
}

async function create(request: Request, h: ResponseToolkit) {
  const { userId } = request.auth.credentials as AuthenticatedCredentials;
  const certificationCenterId = Number(request.params.certificationCenterId);
  const { address, room, date, time, examiner, description } = (request.payload as SessionInfoPayload).data.attributes;

  const sessionId = await usecases.createSession({
    command: { userId, certificationCenterId, address, room, date, time, examiner, description },
  });

  return h.response(await getSerializedSession(sessionId)).code(201);
}

async function update(request: Request) {
  const sessionId = Number(request.params.sessionId);
  const { address, room, date, time, examiner, description } = (request.payload as SessionInfoPayload).data.attributes;

  await enrolmentUsecases.updateSession({ sessionId, address, room, date, time, examiner, description });

  return getSerializedSession(sessionId);
}

async function getSerializedSession(sessionId: number) {
  const session = await sessionForCertificationCenterRepository.get({ id: sessionId });
  if (!session) {
    throw new NotFoundError("La session n'existe pas ou son accès est restreint");
  }
  return serialize(session);
}

export const sessionForCertificationCenterController = { get, create, update };
