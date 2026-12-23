import type { Server } from '@hapi/hapi';
import Joi, { type Schema } from 'joi';

import { identifiersType } from '../../../shared/domain/types/identifiers-type.js';
import { authorization } from './pre-handlers/authorization.js';
import { sessionForSupervisingEventsController } from './session-for-supervising-events-controller.ts';

function register(server: Server) {
  // Without this, open streams would hold the server back until its stop timeout
  server.ext('onPreStop', () => sessionForSupervisingEventsController.closeAll());

  server.route([
    {
      method: 'GET',
      path: '/api/sessions/{sessionId}/supervising/events',
      options: {
        validate: {
          params: Joi.object({
            sessionId: (identifiersType as unknown as { sessionId: Schema }).sessionId,
          }),
        },
        pre: [
          {
            method: (request, h) => authorization.checkUserHaveInvigilatorAccessForSession(request, h),
            assign: 'isInvigilatorForSession',
          },
        ],
        handler: (request, h) => sessionForSupervisingEventsController.subscribe(request, h),
        tags: ['api', 'sessions', 'supervising'],
        notes: [
          'Cette route est restreinte aux surveillants de la session',
          'Elle ouvre un flux d’événements (SSE) qui signale chaque changement de la session à surveiller',
        ],
      },
    },
  ]);
}

export const sessionForSupervisingEventsRoute = {
  name: 'certification/session-management/session-for-supervising-events-api',
  register,
};
