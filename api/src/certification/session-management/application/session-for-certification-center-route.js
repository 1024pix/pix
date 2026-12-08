import { JoiDate } from '@joi/date';
import BaseJoi from 'joi';

import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import { identifiersType } from '../../../shared/domain/types/identifiers-type.js';
import { authorization } from '../../shared/application/pre-handlers/authorization.js';
import { sessionForCertificationCenterController } from './session-for-certification-center-controller.ts';

const Joi = BaseJoi.extend(JoiDate);

const sessionInfoPayload = Joi.object({
  data: {
    attributes: {
      address: Joi.string().required(),
      room: Joi.string().required(),
      date: Joi.date().format('YYYY-MM-DD').required().empty(['', null]),
      time: Joi.string()
        .pattern(/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/)
        .required(),
      examiner: Joi.string().required(),
      description: Joi.string().optional().allow(null, ''),
    },
  },
});

async function register(server) {
  server.route([
    {
      method: 'GET',
      path: '/api/sessions/{sessionId}/for-certification-center',
      options: {
        pre: [{ method: authorization.verifySessionAuthorization, assign: 'authorizationCheck' }],
        validate: {
          params: Joi.object({ sessionId: identifiersType.sessionId }),
        },
        handler: sessionForCertificationCenterController.get,
        tags: ['api', 'sessions', 'session management'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs authentifiés membres du centre de certification lié à la session**\n' +
            '- Elle permet de récupérer la session pour son affichage dans PixCertif\n' +
            '- Route provisoire : remplacera GET /api/sessions/{sessionId}',
        ],
      },
    },
    {
      method: 'POST',
      path: '/api/certification-centers/{certificationCenterId}/sessions',
      options: {
        pre: [
          {
            method: securityPreHandlers.checkUserIsMemberOfCertificationCenter,
            assign: 'isMemberOfCertificationCenter',
          },
        ],
        validate: {
          options: { allowUnknown: true },
          params: Joi.object({ certificationCenterId: identifiersType.certificationCenterId }),
          payload: sessionInfoPayload,
        },
        handler: sessionForCertificationCenterController.create,
        tags: ['api', 'certification-center', 'sessions'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs authentifiés membres du centre de certification**\n' +
            '- Elle permet de créer une session de certification et renvoie la session pour son affichage dans PixCertif\n' +
            '- Route provisoire : remplacera POST /api/certification-centers/{certificationCenterId}/session',
        ],
      },
    },
    {
      method: 'PATCH',
      path: '/api/sessions/{sessionId}/for-certification-center',
      options: {
        pre: [{ method: authorization.verifySessionAuthorization, assign: 'authorizationCheck' }],
        validate: {
          options: { allowUnknown: true },
          params: Joi.object({ sessionId: identifiersType.sessionId }),
          payload: sessionInfoPayload,
        },
        handler: sessionForCertificationCenterController.update,
        tags: ['api', 'sessions', 'session management'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs authentifiés membres du centre de certification lié à la session**\n' +
            '- Elle permet de modifier les informations de la session et renvoie la session pour son affichage dans PixCertif\n' +
            '- Route provisoire : remplacera PATCH /api/sessions/{sessionId}',
        ],
      },
    },
  ]);
}

export const sessionForCertificationCenterRoute = {
  name: 'certification/session-management/session-for-certification-center-api',
  register,
};
