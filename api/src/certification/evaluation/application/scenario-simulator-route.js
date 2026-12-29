import Joi from 'joi';

import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import { getChallengeLocales } from '../../../shared/domain/services/locale-service.js';
import { FlashAssessmentAlgorithmConfiguration } from '../../shared/domain/models/FlashAssessmentAlgorithmConfiguration.js';
import { scenarioSimulatorController } from './scenario-simulator-controller.js';

async function register(server) {
  server.route([
    {
      method: 'POST',
      path: '/api/scenario-simulator',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        validate: {
          options: {
            allowUnknown: true,
          },
          payload: Joi.object()
            .keys({
              initialCapacity: Joi.number().integer().min(-8).max(8),
              numberOfIterations: Joi.number().integer().min(0),
              challengePickProbability: Joi.number().min(0).max(100),
              variationPercent: Joi.number().min(0).max(1),
              capacity: Joi.number().min(-8).max(8).required(),
              accessibilityAdjustmentNeeded: Joi.boolean(),
              locale: Joi.string()
                .valid(...getChallengeLocales())
                .lowercase()
                .required(),
              versionId: Joi.number().integer().min(0).required(),
              stopAtChallenge: Joi.number().min(1).max(32).description('Limit the number of question in an iteration.'),
              skillIds: Joi.array().items(Joi.string()),
              firstPassationIndex: Joi.number()
                .integer()
                .min(0)
                .description(
                  'Seeded draws: iteration k is the passation firstPassationIndex + k, the same capacity and passation always give the same passation',
                ),
              challengesConfiguration: FlashAssessmentAlgorithmConfiguration.overridesSchema
                .unknown(false)
                .description(
                  'Algorithm configuration applied over the version configuration (any key of FlashAssessmentAlgorithmConfiguration, early stop included)',
                ),
            })
            .required(),
        },
        handler: scenarioSimulatorController.simulateFlashAssessmentScenario,
        tags: ['api'],
        notes: [
          'Cette route est restreinte aux utilisateurs authentifiés',
          'Elle renvoie la liste de challenges passés avec le nouvel algorithme ainsi que le niveau estimé, pour une liste de réponses données',
        ],
      },
    },
    {
      method: 'GET',
      path: '/api/scenario-simulator/versions/{versionId}/challenges',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        validate: {
          params: Joi.object({
            versionId: Joi.number().integer().min(0).required(),
          }),
          query: Joi.object({
            locale: Joi.string()
              .valid(...getChallengeLocales())
              .lowercase()
              .required(),
          }),
        },
        handler: scenarioSimulatorController.getChallengeBank,
        tags: ['api'],
        notes: [
          'Cette route est restreinte aux utilisateurs Super Admin',
          'Elle renvoie la banque de questions calibrées d’une version, telle que le simulateur la tire (avant le filtre d’accessibilité)',
        ],
      },
    },
    {
      method: 'POST',
      path: '/api/scenario-simulator/configuration-validation',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        validate: {
          payload: Joi.object({
            versionId: Joi.number().integer().min(0).required(),
            challengesConfiguration: Joi.object(
              Object.fromEntries(
                FlashAssessmentAlgorithmConfiguration.configurationKeys.map((key) => [key, Joi.any()]),
              ),
            )
              .unknown(false)
              .description('Settings applied over the version configuration, validated by the route handler'),
          }).required(),
        },
        handler: scenarioSimulatorController.validateConfiguration,
        tags: ['api'],
        notes: [
          'Cette route est restreinte aux utilisateurs Super Admin',
          'Elle valide une configuration de l’algorithme appliquée par-dessus celle de la version : configuration fusionnée si elle est valide, erreurs sinon',
        ],
      },
    },
  ]);
}

export const scenarioSimulatorRoute = { name: 'certification/evaluation/scenario-simulator-api', register };
