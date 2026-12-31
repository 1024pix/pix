import { usecases } from '../domain/usecases/index.js';

async function authorizeToStart(request, h) {
  const candidateId = request.params.certificationCandidateId;
  const authorizedToStart = request.payload['authorized-to-start'];

  if (authorizedToStart) {
    await usecases.authorizeCandidateToStart({ candidateId });
  } else {
    await usecases.unauthorizeCandidateToStart({ candidateId });
  }

  return h.response().code(204);
}

async function authorizeToResume(request, h) {
  const candidateId = request.params.certificationCandidateId;

  await usecases.authorizeCandidateToResume({ candidateId });

  return h.response().code(204);
}

async function endAssessmentByInvigilator(request) {
  const certificationCandidateId = request.params.certificationCandidateId;

  await usecases.endAssessmentByInvigilator({ certificationCandidateId });

  return null;
}

const certificationCandidateController = {
  authorizeToStart,
  authorizeToResume,
  endAssessmentByInvigilator,
};
export { certificationCandidateController };
