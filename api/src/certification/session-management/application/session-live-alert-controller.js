import * as supervisingEventsRepository from '../../shared/infrastructure/repositories/supervising-events-repository.ts';
import { usecases } from '../domain/usecases/index.js';

async function dismissLiveAlert(request, h, dependencies = { supervisingEventsRepository }) {
  const { sessionId, candidateId: userId } = request.params;

  await usecases.dismissLiveAlert({ sessionId, userId });
  dependencies.supervisingEventsRepository.notifySessionChanged({ sessionId });

  return h.response().code(204);
}

async function validateLiveAlert(request, h, dependencies = { supervisingEventsRepository }) {
  const { sessionId, candidateId: userId } = request.params;
  const { subcategory } = request.payload;

  try {
    await usecases.validateLiveAlert({ sessionId, userId, subcategory });
  } finally {
    // When the candidate has answered in the meantime, the alert is dismissed and an error is thrown
    dependencies.supervisingEventsRepository.notifySessionChanged({ sessionId });
  }

  return h.response().code(204);
}

export const sessionLiveAlertController = {
  dismissLiveAlert,
  validateLiveAlert,
};
