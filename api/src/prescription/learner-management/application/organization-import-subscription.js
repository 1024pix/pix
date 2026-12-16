import Boom from '@hapi/boom';

import * as checkUserBelongsToOrganizationUseCase from '../../../shared/application/usecases/checkUserBelongsToOrganization.js';

/**
 * Websocket channel notifying that an import of the organization has finished.
 * Messages carry no business data: clients are expected to fetch the import status through the HTTP API.
 */
const ORGANIZATION_IMPORT_STATUS_CHANNEL_PATTERN = '/organizations/{organizationId}/import-status';

export const getOrganizationImportStatusChannel = (organizationId) => `/organizations/${organizationId}/import-status`;

export const onSubscribeToOrganizationImportStatus = async (
  socket,
  path,
  params,
  dependencies = { checkUserBelongsToOrganizationUseCase },
) => {
  const userId = socket.auth?.credentials?.userId;
  if (!userId) throw Boom.forbidden();

  const belongsToOrganization = await dependencies.checkUserBelongsToOrganizationUseCase.execute(
    userId,
    params.organizationId,
  );
  if (!belongsToOrganization) throw Boom.forbidden();
};

// hapi calls `register(server, options)`: dependencies cannot be injected through its second argument.
const register = async (server) => {
  server.subscription(ORGANIZATION_IMPORT_STATUS_CHANNEL_PATTERN, {
    onSubscribe: (socket, path, params) => onSubscribeToOrganizationImportStatus(socket, path, params),
  });
};

export const organizationImportSubscription = {
  name: 'prescription/learner-management/organization-import-subscription',
  register,
};
