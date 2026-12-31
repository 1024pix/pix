import * as supervisingEventsRepository from '../../shared/infrastructure/repositories/supervising-events-repository.ts';
import { usecases } from '../domain/usecases/index.js';

export const companionAlertController = {
  async clear(request, h, dependencies = { supervisingEventsRepository }) {
    const { sessionId, userId } = request.params;

    await usecases.clearCompanionAlert({ sessionId, userId });
    dependencies.supervisingEventsRepository.notifySessionChanged({ sessionId });

    return h.response().code(204);
  },
};
