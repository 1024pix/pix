import Joi from 'joi';

import { securityPreHandlers } from '../../../shared/application/security-pre-handlers.js';
import { getChallengeLocales } from '../../../shared/domain/services/locale-service.js';
import { FlashAssessmentAlgorithmConfiguration } from '../../shared/domain/models/FlashAssessmentAlgorithmConfiguration.js';
import { scenarioSimulatorController } from './scenario-simulator-controller.js';

const SIMULATION_BATCH_MAX_BYTES = 20 * 1024 * 1024;
const ANSWER_STATUSES = ['ok', 'ko'];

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
    {
      method: 'POST',
      path: '/api/scenario-simulator/capacity-recalculation',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        payload: { maxBytes: SIMULATION_BATCH_MAX_BYTES },
        validate: {
          payload: Joi.object({
            versionId: Joi.number().integer().min(0).required(),
            initialCapacity: Joi.number(),
            variationPercent: Joi.number().min(0).max(1),
            passations: Joi.array()
              .items(
                Joi.object({
                  answers: Joi.array()
                    .items(
                      Joi.object({
                        challengeId: Joi.string().required(),
                        answerStatus: Joi.string()
                          .valid(...ANSWER_STATUSES)
                          .required(),
                      }),
                    )
                    .required(),
                }),
              )
              .min(1)
              .required(),
          }).required(),
        },
        handler: scenarioSimulatorController.recalculateCapacities,
        tags: ['api'],
        notes: [
          'Cette route est restreinte aux utilisateurs Super Admin',
          'Elle recalcule, avec l’algorithme flash et les calibrations de la version, la capacité et l’erreur type après chaque réponse de chaque passation du lot',
        ],
      },
    },
    {
      method: 'POST',
      path: '/api/scenario-simulator/early-stop-replay',
      config: {
        pre: [
          {
            method: securityPreHandlers.checkAdminMemberHasRoleSuperAdmin,
            assign: 'hasAuthorizationToAccessAdminScope',
          },
        ],
        payload: { maxBytes: SIMULATION_BATCH_MAX_BYTES },
        validate: {
          payload: Joi.object({
            configurations: Joi.array()
              .items(
                Joi.object({
                  earlyStopConsecutiveFailures: Joi.number().integer().min(1).required(),
                  earlyStopMinimumLength: Joi.number().integer().min(0).required(),
                  earlyStopCapacityThreshold: Joi.number().required(),
                  earlyStopConfidence: Joi.number().greater(0).less(1).required(),
                }),
              )
              .min(1)
              .required(),
            maximumLength: Joi.number().integer().min(1).required(),
            passations: Joi.array()
              .items(
                Joi.object({
                  answers: Joi.array()
                    .items(
                      Joi.object({
                        challengeId: Joi.string().required(),
                        answerStatus: Joi.string()
                          .valid(...ANSWER_STATUSES)
                          .required(),
                        estimatedCapacity: Joi.number().required(),
                        errorRate: Joi.number().required(),
                      }),
                    )
                    .required(),
                }),
              )
              .min(1)
              .required(),
          }).required(),
        },
        handler: scenarioSimulatorController.replayEarlyStop,
        tags: ['api'],
        notes: [
          'Cette route est restreinte aux utilisateurs Super Admin',
          'Elle rejoue l’arrêt anticipé (R4) sur des passations enregistrées : étape d’arrêt de chaque passation du lot pour chaque configuration',
        ],
      },
    },
  ]);
}

export const scenarioSimulatorRoute = { name: 'certification/evaluation/scenario-simulator-api', register };
