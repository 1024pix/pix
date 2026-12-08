import { normalize } from '../../../shared/infrastructure/utils/string-utils.js';
import { usecases } from '../domain/usecases/index.js';
import { candidateSerializer } from '../infrastructure/serializers/candidate-serializer.js';

async function remove(request, h) {
  const sessionId = request.params.sessionId;

  await usecases.deleteSession({ sessionId });

  return h.response().code(204);
}

async function createCandidateParticipation(request, h) {
  const userId = request.auth.credentials.userId;
  const sessionId = request.params.sessionId;
  const firstName = request.payload.data.attributes['first-name'].trim();
  const lastName = request.payload.data.attributes['last-name'].trim();
  const birthdate = request.payload.data.attributes['birthdate'];

  const origin = request.headers.origin || request.headers.referer;
  const isFrenchDomainExtension = origin ? new URL(origin).hostname.endsWith('.fr') : false;

  const candidate = await usecases.registerCandidateParticipation({
    userId,
    sessionId,
    firstName,
    lastName,
    birthdate,
    isFrenchDomainExtension,
    normalizeStringFnc: normalize,
  });

  return h.response(candidateSerializer.serializeForParticipation(candidate)).created();
}

const sessionController = {
  remove,
  createCandidateParticipation,
};
export { sessionController };
