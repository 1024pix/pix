import { JoiDate } from '@joi/date';
import BaseJoi from 'joi';

import {
  BadRequestError,
  sendJsonApiError,
  UnprocessableEntityError,
} from '../../../shared/application/errors/http-errors.js';
import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import { identifiersType, studentIdentifierType } from '../../../shared/domain/types/identifiers-type.js';
import { PasswordSchema } from '../../../shared/domain/validators/password-validator.js';
import { UsernameSchema } from '../../../shared/domain/validators/username-validator.js';
import { scoOrganizationLearnerController } from './sco-organization-learner-controller.js';

const Joi = BaseJoi.extend(JoiDate);

const register = async function (server) {
  server.route([
    {
      method: 'POST',
      path: '/api/sco-organization-learners/external',
      config: {
        auth: false,
        handler: scoOrganizationLearnerController.createUserAndReconcileToOrganizationLearnerFromExternalUser,
        validate: {
          options: {
            allowUnknown: false,
          },
          payload: Joi.object({
            data: {
              attributes: {
                'organization-id': Joi.number().empty(null).required(),
                'external-user-token': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                birthdate: Joi.date().format('YYYY-MM-DD').raw().required(),
                'access-token': Joi.string().allow(null).optional(),
              },
              type: 'external-users',
            },
          }),
        },
        notes: [
          "Cette route crée un compte utilisateur suite à une connexion provenant d'un IDP externe (GAR). " +
            "Les informations sont fournies dans un token. Elle réconcilie également cet utilisateur avec l'inscription " +
            "de l'élève au sein de l'organisation qui a créé la campagne.",
        ],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'POST',
      path: '/api/sco-organization-learners/dependent',
      config: {
        auth: false,
        handler: scoOrganizationLearnerController.createAndReconcileUserToOrganizationLearner,
        validate: {
          options: {
            allowUnknown: true,
          },
          payload: Joi.object({
            data: {
              attributes: {
                'first-name': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                'last-name': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                birthdate: Joi.date().format('YYYY-MM-DD').raw().required(),
                'organization-id': Joi.number().empty(null).required(),
                'redirection-url': Joi.string().uri().empty(null).required(),
                password: PasswordSchema.required(),
                'with-username': Joi.boolean().required(),
                username: UsernameSchema.allow(null),
              },
            },
          }),
        },
        notes: [
          "Cette route crée un utilisateur et l'associe à l'élève trouvé au sein de l'organisation à laquelle " +
            'appartient la campagne spécifiée',
        ],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'POST',
      path: '/api/sco-organization-learners/password-update',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkUserBelongsToScoOrganizationAndManagesStudents,
            assign: 'belongsToScoOrganizationAndManageStudents',
          },
        ],
        handler: scoOrganizationLearnerController.updatePassword,
        validate: {
          options: {
            allowUnknown: true,
          },
          payload: Joi.object({
            data: {
              attributes: {
                'organization-id': identifiersType.campaignId,
                'organization-learner-id': identifiersType.organizationLearnerId,
              },
            },
          }),
          failAction: (request, h) => {
            return sendJsonApiError(
              new BadRequestError('The server could not understand the request due to invalid syntax.'),
              h,
            );
          },
        },
        notes: [
          "- Met à jour le mot de passe d'un utilisateur identifié par son identifiant élève\n" +
            "- La demande de modification du mot de passe doit être effectuée par un membre de l'organisation à laquelle appartient l'élève.",
        ],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'POST',
      path: '/api/sco-organization-learners/batch-username-password-generate',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkUserBelongsToScoOrganizationAndManagesStudents,
            assign: 'belongsToScoOrganizationAndManageStudents',
          },
        ],
        handler: scoOrganizationLearnerController.batchGenerateOrganizationLearnersUsernameWithTemporaryPassword,
        validate: {
          options: {
            allowUnknown: true,
          },
          payload: Joi.object({
            data: {
              attributes: {
                'organization-id': identifiersType.campaignId,
                'organization-learners-id': Joi.array().items(identifiersType.organizationLearnerId),
              },
            },
          }),
          failAction: (request, h) => {
            return sendJsonApiError(
              new BadRequestError('The server could not understand the request due to invalid syntax.'),
              h,
            );
          },
        },
        notes: [
          '- Génère les identifiants et les mots de passe à usage unique des élèves dont les identifiants sont passés en paramètre dans un fichier CSV\n' +
            "- La demande de génération doit être effectuée par un membre de l'organisation à laquelle appartiennent les élèves.",
        ],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'POST',
      path: '/api/sco-organization-learners/username-password-generation',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkUserBelongsToScoOrganizationAndManagesStudents,
            assign: 'belongsToScoOrganizationAndManageStudents',
          },
        ],
        handler: scoOrganizationLearnerController.generateUsernameWithTemporaryPassword,
        validate: {
          options: {
            allowUnknown: true,
          },
          payload: Joi.object({
            data: {
              attributes: {
                'organization-id': identifiersType.organizationId,
                'organization-learner-id': identifiersType.organizationLearnerId,
              },
            },
          }),
        },
        notes: [
          "- Génère un identifiant pour l'élève avec un mot de passe temporaire \n" +
            "- La demande de génération d'identifiant doit être effectuée par un membre de l'organisation à laquelle appartient l'élève.",
        ],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'PUT',
      path: '/api/sco-organization-learners/possibilities',
      config: {
        auth: false,
        handler: scoOrganizationLearnerController.generateUsername,
        validate: {
          options: {
            allowUnknown: true,
          },
          payload: Joi.object({
            data: {
              attributes: {
                'first-name': Joi.string().trim().empty(null).required(),
                'last-name': Joi.string().trim().empty(null).required(),
                birthdate: Joi.date().format('YYYY-MM-DD').raw().required(),
                'organization-id': Joi.number().empty(null).required(),
              },
            },
          }),
          failAction: (request, h) => {
            return sendJsonApiError(new UnprocessableEntityError('Un des champs saisis n’est pas valide.'), h);
          },
        },
        notes: [
          '- Elle permet de savoir si un élève identifié par son nom, prénom et date de naissance est inscrit à ' +
            "l'organisation détenant la campagne. Cet élève n'est, de plus, pas encore associé à l'organisation.",
        ],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'PUT',
      path: '/api/organizations/{organizationId}/sco-organization-learners/{organizationLearnerId}/unblock',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkUserBelongsToScoOrganizationAndManagesStudents,
            assign: 'belongsToScoOrganizationAndManageStudents',
          },
        ],
        handler: scoOrganizationLearnerController.unblockOrganizationLearnerAccount,
        notes: ["- Permet à un membre d'une organisation de débloquer le compte d'un élève"],
        tags: ['api', 'sco-organization-learners'],
      },
    },
    {
      method: 'POST',
      path: '/api/sco-organization-learners/account-recovery',
      config: {
        auth: false,
        handler: scoOrganizationLearnerController.checkScoAccountRecovery,
        validate: {
          payload: Joi.object({
            data: {
              attributes: {
                'first-name': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                'last-name': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                'ine-ina': studentIdentifierType,
                birthdate: Joi.date().format('YYYY-MM-DD').required(),
              },
            },
          }).options({ allowUnknown: true }),
        },
        notes: [
          'Permet de rechercher un ancien élève par son ine/ina, prénom, nom, date de naissance pour récupérer son compte Pix.',
        ],
        tags: ['api', 'sco-organization-learners', 'account-recovery'],
      },
    },
    {
      method: 'POST',
      path: '/api/account-recovery',
      config: {
        auth: false,
        handler: scoOrganizationLearnerController.sendEmailForScoAccountRecovery,
        validate: {
          payload: Joi.object({
            data: Joi.object({
              attributes: Joi.object({
                'first-name': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                'last-name': Joi.string().empty(Joi.string().regex(/^\s*$/)).required(),
                'ine-ina': studentIdentifierType.required(),
                birthdate: Joi.date().format('YYYY-MM-DD').required(),
                email: Joi.string().email().required(),
              }).required(),
            }).required(),
          }),
          options: {
            allowUnknown: true,
          },
        },
        notes: ["Permet d'envoyer un mail de demande de récupération de compte Pix à un ancien élève."],
        tags: ['api', 'sco-organization-learners', 'account-recovery'],
      },
    },
  ]);
};

export const scoOrganizationLearnerRoute = {
  name: 'prescription/organization-learner/sco-organization-learner-api',
  register,
};
