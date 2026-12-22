import { JoiDate } from '@joi/date';
import BaseJoi from 'joi';
const Joi = BaseJoi.extend(JoiDate);
import { identifiersType } from '../../../shared/domain/types/identifiers-type.js';
import { authorization } from '../../shared/application/pre-handlers/authorization.js';
import { enrolmentController } from './enrolment-controller.js';

async function register(server) {
  server.route([
    {
      method: 'PUT',
      path: '/api/sessions/{sessionId}/enrol-students-to-session',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
          }),
          payload: Joi.object({
            data: Joi.object({
              attributes: Joi.object({
                'organization-learner-ids': Joi.array().items(identifiersType.organizationLearnerId).required(),
              }).required(),
            }).required(),
          }),
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: enrolmentController.enrolStudentsToSession,
        notes: [
          '- **Cette route est restreinte aux utilisateurs authentifiés**\n' +
            '- Dans le cadre du SCO, inscrit un élève à une session de certification',
        ],
        tags: ['api', 'sessions', 'students'],
      },
    },
    {
      method: 'GET',
      path: '/api/sessions/{sessionId}/candidates-import-sheet',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
          }),
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: enrolmentController.getCandidatesImportSheet,
        tags: ['api', 'sessions'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs appartenant à un centre de certification ayant créé la session**\n' +
            "- Cette route permet de télécharger le template d'import des candidats d'une certification au format ods",
        ],
      },
    },
    {
      method: 'POST',
      path: '/api/sessions/{sessionId}/certification-candidates/import',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
          }),
        },
        payload: {
          parse: 'gunzip',
          maxBytes: 1048576 * 10, // 10MB
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: enrolmentController.importCertificationCandidatesFromCandidatesImportSheet,
        tags: ['api', 'sessions'],
        notes: [
          '- **Cette route est restreinte aux utilisateurs authentifiés et appartenant à un centre de certification ayant créé la session**\n' +
            '- Elle permet de récupérer la liste des candidats à inscrire contenue dans le PV de session format ODS envoyé',
        ],
      },
    },
  ]);
}

export const enrolmentRoute = { name: 'certification/enrolment/enrolment-api', register };
