import Oppsy from '@1024pix/oppsy';
import Hapi from '@hapi/hapi';
import Nes from '@hapi/nes';
import { parse } from 'neoqs';

import { config } from './config/config.js';
import { setupErrorHandling } from './config/server-setup-error-handling.js';
import { databaseConnectionRegistry } from './db/database-connection-registry.js';
import {
  attachTargetProfileRoutes,
  certificationConfigurationRoutes,
  scoBlockedAccessDatesRoutes,
  scoWhitelistRoutes,
} from './src/certification/configuration/routes.js';
import { certificationEnrolmentRoutes } from './src/certification/enrolment/routes.js';
import { certificationEvaluationRoutes } from './src/certification/evaluation/routes.js';
import { certificationResultRoutes } from './src/certification/results/routes.js';
import { certificationSessionRoutes } from './src/certification/session-management/routes.js';
import { announcementRoutes } from './src/communication/announcements/routes.js';
import { bannerRoutes } from './src/communication/banner/routes.js';
import { deprecatedRoutes } from './src/deprecated/application/routes.js';
import { devcompRoutes } from './src/devcomp/routes.js';
import { evaluationRoutes } from './src/evaluation/routes.js';
import { identityAccessManagementRoutes } from './src/identity-access-management/application/routes.js';
import * as serverAuthentication from './src/identity-access-management/infrastructure/server-authentication.js';
import { learningContentRoutes } from './src/learning-content/routes.js';
import { llmRoutes } from './src/llm/routes.js';
import { ltiRoutes } from './src/lti/application/lti.route.js';
import {
  jwtCookieScheme,
  jwtCookieSchemeName,
  ltiDeepLinkingStrategyConfiguration,
  ltiDeepLinkingStrategyName,
} from './src/lti/infrastructure/lti-authentication.js';
import { organizationalEntitiesRoutes } from './src/organizational-entities/application/routes.js';
import { campaignRoutes } from './src/prescription/campaign/routes.js';
import { campaignParticipationsRoutes } from './src/prescription/campaign-participation/routes.js';
import { learnerManagementRoutes } from './src/prescription/learner-management/routes.js';
import { organizationLearnerRoutes } from './src/prescription/organization-learner/routes.js';
import { organizationLearnerFeatureRoutes } from './src/prescription/organization-learner-feature/routes.js';
import { stagesModuleRoutes } from './src/prescription/stages/routes.js';
import { targetProfileRoutes } from './src/prescription/target-profile/routes.js';
import { privacyRoutes } from './src/privacy/application/routes.js';
import { profileRoutes } from './src/profile/routes.js';
import { questRoutes } from './src/quest/routes.js';
import { schoolRoutes } from './src/school/routes.js';
import { installHapiHook } from './src/shared/infrastructure/execution-context-manager.js';
import { featureToggles } from './src/shared/infrastructure/feature-toggles/index.js';
import { instrumentHapiServer } from './src/shared/infrastructure/open-telemetry/hapi-tracing.js';
import { isOpenTelemetryInitialized } from './src/shared/infrastructure/open-telemetry/state.js';
import { plugins } from './src/shared/infrastructure/plugins/index.js';
import { deserializer } from './src/shared/infrastructure/serializers/jsonapi/deserializer.js';
import { registerWebsocketRelay } from './src/shared/infrastructure/websocket/websocket-relay.js';
import { sharedRoutes } from './src/shared/routes.js';
import { swaggers } from './src/shared/swaggers.js';
import { handleFailAction } from './src/shared/validate.js';
import { teamRoutes } from './src/team/application/routes.js';

const certificationRoutes = [
  attachTargetProfileRoutes,
  certificationConfigurationRoutes,
  certificationEnrolmentRoutes,
  certificationResultRoutes,
  certificationSessionRoutes,
  scoBlockedAccessDatesRoutes,
  scoWhitelistRoutes,
  certificationEvaluationRoutes,
].flat();

const prescriptionRoutes = [
  learnerManagementRoutes,
  organizationLearnerRoutes,
  organizationLearnerFeatureRoutes,
  targetProfileRoutes,
  campaignRoutes,
  campaignParticipationsRoutes,
].flat();

installHapiHook();

const { logOpsMetrics, port, logging } = config;

export const createServer = async () => {
  const server = await createBareServer();

  await server.register(Nes);
  registerWebsocketRelay(server);

  setupOpenTelemetry(server);

  if (logOpsMetrics && !config.metrics.isOppsyDisabled) {
    await enableOppsyMetrics(server);
  }

  setupErrorHandling(server);

  await setupAuthentication(server);

  await setupRoutesAndPlugins(server);

  await setupOpenApiSpecification(server);

  setupDeserialization(server);

  return server;
};

const createBareServer = async function () {
  const serverResponseTimeout = config.timeouts.server;
  const serverConfiguration = {
    compression: false,
    debug: { request: false, log: false },
    routes: {
      validate: {
        failAction: handleFailAction,
      },
      cors: {
        origin: ['*'],
        additionalHeaders: ['X-Requested-With'],
      },
      response: {
        emptyStatusCode: 204,
      },
      timeout: {
        server: serverResponseTimeout === 0 ? false : serverResponseTimeout,
      },
    },
    port,
    query: {
      parser: (query) => parse(query),
    },
    router: {
      isCaseSensitive: false,
      stripTrailingSlash: true,
    },
  };

  // Force https on non-dev environments
  if (config.environment !== 'development') {
    serverConfiguration.routes.security = {
      hsts: {
        includeSubDomains: true,
        preload: true,
        maxAge: 31536000,
      },
    };
  }

  return new Hapi.server(serverConfiguration);
};

const enableOppsyMetrics = async function (server) {
  const oppsy = new Oppsy(server);

  oppsy.on('ops', (data) => {
    server.log(['ops'], {
      ...data,
      ...databaseConnectionRegistry.getPoolMetrics(),
    });
  });

  oppsy.start(logging.opsEventIntervalInSeconds * 1000);
  server.oppsy = oppsy;
};

const setupDeserialization = function (server) {
  server.ext('onPreHandler', async (request, h) => {
    if (request.payload?.data) {
      request.deserializedPayload = await deserializer.deserialize(request.payload);
    }
    return h.continue;
  });
};

async function setupAuthentication(server) {
  Object.values(serverAuthentication.schemes).forEach((scheme) => {
    server.auth.scheme(scheme.name, scheme.scheme);
  });
  Object.values(serverAuthentication.strategies).forEach((strategy) => {
    server.auth.strategy(strategy.name, strategy.schemeName, strategy.configuration);
  });
  server.auth.default(serverAuthentication.strategies.jwtUser.name);
  const isLtiEnabled = await featureToggles.get('isLtiEnabled');
  if (!isLtiEnabled) {
    return;
  }
  server.auth.scheme(jwtCookieSchemeName, jwtCookieScheme);
  server.auth.strategy(ltiDeepLinkingStrategyName, jwtCookieSchemeName, ltiDeepLinkingStrategyConfiguration);
}

const rootRoute = {
  name: 'root',
  register: async function (server) {
    server.route([
      {
        method: 'GET',
        path: '/',
        config: {
          auth: false,
          handler: (_, h) => h.response().code(204),
        },
      },
    ]);
  },
};

const setupRoutesAndPlugins = async function (server) {
  await server.register(
    [
      plugins,
      deprecatedRoutes,
      identityAccessManagementRoutes,
      privacyRoutes,
      organizationalEntitiesRoutes,
      sharedRoutes,
      profileRoutes,
      questRoutes,
      evaluationRoutes,
      stagesModuleRoutes,
      devcompRoutes,
      schoolRoutes,
      teamRoutes,
      learningContentRoutes,
      certificationRoutes,
      prescriptionRoutes,
      bannerRoutes,
      announcementRoutes,
      llmRoutes,
      ltiRoutes,
      rootRoute,
    ].flat(),
  );
};

const setupOpenApiSpecification = async function (server) {
  for (const swaggerRegisterArgs of swaggers) {
    await server.register(...swaggerRegisterArgs);
  }
};

const setupOpenTelemetry = function (server) {
  if (isOpenTelemetryInitialized()) {
    instrumentHapiServer(server);
  }
};
