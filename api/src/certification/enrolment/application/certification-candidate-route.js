import { JoiDate } from '@joi/date';
import BaseJoi from 'joi';

import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import { identifiersType } from '../../../shared/domain/types/identifiers-type.js';
import { authorization } from '../../shared/application/pre-handlers/authorization.js';
import { SUBSCRIPTION_TYPES } from '../../shared/domain/constants.js';
import { Frameworks } from '../../shared/domain/models/Frameworks.js';
import { certificationCandidateController } from './certification-candidate-controller.js';
import { enrolmentSecurityPreHandlers } from './securiy-pre-handlers.js';

const Joi = BaseJoi.extend(JoiDate);

async function register(server) {
  server.route([
    {
      method: 'POST',
      path: '/api/sessions/{sessionId}/certification-candidates',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
          }),
          payload: Joi.object({
            data: {
              type: Joi.string().valid('certification-candidates').required(),
              attributes: {
                'accessibility-adjustment-needed': Joi.boolean().required(),
                'first-name': Joi.string().empty(['', null]).required(),
                'last-name': Joi.string().empty(['', null]).required(),
                'birth-city': Joi.string().empty(['', null]),
                'birth-province-code': Joi.string().empty(['', null]),
                'birth-country': Joi.string().empty(['', null]),
                'birth-postal-code': Joi.string().empty(['', null]),
                'birth-insee-code': Joi.string().empty(['', null]),
                'result-recipient-email': Joi.string().empty(['', null]),
                'external-id': Joi.string().empty(['', null]),
                'extra-time-percentage': Joi.number().empty([null]),
                'billing-mode': Joi.string().empty(['', null]),
                'prepayment-code': Joi.string().empty(['', null]),
                'is-linked': Joi.boolean().valid(false).optional(),
                sex: Joi.string().empty(['', null]).required(),
                // Ignored: still accepted for clients not yet updated, to be removed with the column
                email: Joi.string().empty(['', null]),
                birthdate: Joi.date().format('YYYY-MM-DD').raw().required().messages({
                  'date.format': 'CANDIDATE_BIRTHDATE_FORMAT_NOT_VALID',
                }),
                'organization-learner-id': Joi.number().empty(null).forbidden(),
                subscription: Joi.string().valid(...Object.values(Frameworks)),
                subscriptions: Joi.array()
                  .items(
                    Joi.object({
                      type: Joi.string().valid(...Object.values(SUBSCRIPTION_TYPES)),
                      complementaryCertificationKey: Joi.string()
                        .valid(...Object.values(Frameworks))
                        .allow(null),
                    }),
                  )
                  .min(1)
                  .max(2),
              },
              relationships: Joi.any(),
            },
          }),
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: certificationCandidateController.addCandidate,
        tags: ['api', 'sessions', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle ajoute un candidat de certification à la session.',
        ],
      },
    },
    {
      method: 'GET',
      path: '/api/sessions/{sessionId}/certification-candidates',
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
        handler: certificationCandidateController.getEnrolledCandidates,
        tags: ['api', 'sessions', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle retourne les candidats de certification inscrits à la session.',
        ],
      },
    },
    {
      method: 'GET',
      path: '/api/admin/sessions/{sessionId}/certification-candidates',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
          }),
        },
        pre: [
          {
            method: (request, h) =>
              securityPreHandlers.hasAtLeastOneAccessOf([
                securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
                securityPreHandlers.checkAdminMemberHasRoleCertif,
                securityPreHandlers.checkAdminMemberHasRoleSupport,
                securityPreHandlers.checkAdminMemberHasRoleMetier,
              ])(request, h),
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        handler: certificationCandidateController.getSessionCandidates,
        tags: ['api', 'sessions', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle retourne les candidats de certification inscrits à la session.',
        ],
      },
    },
    {
      method: 'GET',
      path: '/api/certification-candidates/{certificationCandidateId}',
      config: {
        validate: {
          params: Joi.object({
            certificationCandidateId: identifiersType.certificationCandidateId,
          }),
        },
        pre: [
          {
            method: enrolmentSecurityPreHandlers.checkUserIsCandidate,
            assign: 'authorizationCheck',
          },
        ],
        handler: certificationCandidateController.getCandidate,
        tags: ['api', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle permet à un candidat de récupérer ses informations',
        ],
      },
    },
    {
      method: 'GET',
      path: '/api/sessions/{sessionId}/certification-candidates/{certificationCandidateId}',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
            certificationCandidateId: identifiersType.certificationCandidateId,
          }),
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: certificationCandidateController.getEnrolledCandidate,
        tags: ['api', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          "Elle permet à un membre de centre de certification de récupérer les informations d'un candidat",
        ],
      },
    },
    {
      method: 'DELETE',
      path: '/api/sessions/{sessionId}/certification-candidates/{certificationCandidateId}',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
            certificationCandidateId: identifiersType.certificationCandidateId,
          }),
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: certificationCandidateController.deleteCandidate,
        tags: ['api', 'sessions', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle supprime un candidat de certification à la session.',
        ],
      },
    },
    {
      method: 'PATCH',
      path: '/api/certification-candidates/{certificationCandidateId}/validate-certification-instructions',
      config: {
        validate: {
          params: Joi.object({
            certificationCandidateId: identifiersType.certificationCandidateId,
          }),
        },
        pre: [
          {
            method: enrolmentSecurityPreHandlers.checkUserIsCandidate,
            assign: 'authorizationCheck',
          },
        ],
        handler: certificationCandidateController.validateCertificationInstructions,
        tags: ['api', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle permet à un candidat de valider les instructions de certification',
        ],
      },
    },
    {
      method: 'PATCH',
      path: '/api/sessions/{sessionId}/certification-candidates/{certificationCandidateId}',
      config: {
        validate: {
          params: Joi.object({
            sessionId: identifiersType.sessionId,
            certificationCandidateId: identifiersType.certificationCandidateId,
          }),
          payload: Joi.object({
            data: {
              type: Joi.string().valid('certification-candidates').required(),
              attributes: {
                'accessibility-adjustment-needed': Joi.boolean().required(),
                'last-name': Joi.string().required(),
                'first-name': Joi.string().required(),
                'birth-country': Joi.string().required(),
                'birth-city': Joi.string().allow(null).required(),
                'birth-postal-code': Joi.string().allow(null).required(),
                'birth-insee-code': Joi.string().allow(null).required(),
                'external-id': Joi.string().allow(null).required(),
                'birth-province-code': Joi.string().allow(null).required(),
                'result-recipient-email': Joi.string().allow(null).required(),
                'extra-time-percentage': Joi.number().allow(null).required(),
                'billing-mode': Joi.string().required(),
                'prepayment-code': Joi.string().allow(null).required(),
                'is-linked': Joi.boolean().valid(false).optional(),
                sex: Joi.string().required(),
                // Ignored: still accepted for clients not yet updated, to be removed with the column
                email: Joi.string().allow(null),
                birthdate: Joi.date().format('YYYY-MM-DD').raw().required().messages({
                  'date.format': 'CANDIDATE_BIRTHDATE_FORMAT_NOT_VALID',
                }),
                'organization-learner-id': Joi.number().empty(null).forbidden(),
                subscription: Joi.string().valid(...Object.values(Frameworks)),
              },
              relationships: Joi.any(),
            },
          }),
        },
        pre: [
          {
            method: authorization.verifySessionAuthorization,
            assign: 'authorizationCheck',
          },
        ],
        handler: certificationCandidateController.updateEnrolledCandidate,
        tags: ['api', 'sessions', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          "Elle permet de modifier les informations d'un candidat",
        ],
      },
    },
    {
      method: 'GET',
      path: '/api/admin/certification-candidates/{certificationCandidateId}/timeline',
      config: {
        validate: {
          params: Joi.object({
            certificationCandidateId: identifiersType.certificationCandidateId,
          }),
        },
        pre: [
          {
            method: (request, h) =>
              securityPreHandlers.hasAtLeastOneAccessOf([
                securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
                securityPreHandlers.checkAdminMemberHasRoleCertif,
                securityPreHandlers.checkAdminMemberHasRoleSupport,
                securityPreHandlers.checkAdminMemberHasRoleMetier,
              ])(request, h),
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        handler: certificationCandidateController.getTimeline,
        tags: ['api', 'certification-candidates'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          "Elle permet de voir la liste des évènement durant la certification d'un candidat",
        ],
      },
    },
  ]);
}

export const certificationCandidateRoute = { name: 'certification/enrolment/certification-candidate-api', register };
