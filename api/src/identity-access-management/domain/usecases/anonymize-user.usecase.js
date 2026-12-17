import { withTransaction } from '../../../shared/domain/DomainTransaction.js';

/**
 * @typedef {function} anonymizeUser
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.updatedByUserId
 * @param {UserRepository} params.userRepository
 * @param {LastUserApplicationConnectionsRepository} params.lastUserApplicationConnectionsRepository
 * @param {UserLoginRepository} params.userLoginRepository
 * @param {RefreshTokenRepository} params.refreshTokenRepository
 * @param {ResetPasswordDemandRepository} params.resetPasswordDemandRepository
 * @param {AuthenticationMethodRepository} params.authenticationMethodRepository
 * @return {Promise<void>}
 */
export const anonymizeUser = withTransaction(async function ({
  userId,
  updatedByUserId,
  userRepository,
  authenticationMethodRepository,
  lastUserApplicationConnectionsRepository,
  userLoginRepository,
  resetPasswordDemandRepository,
  revokedUserAccessRepository,
  refreshTokenRepository,
}) {
  await authenticationMethodRepository.removeAllAuthenticationMethodsByUserId({ userId });

  await _anonymizeLastApplicationConnection(lastUserApplicationConnectionsRepository, { userId });

  await _anonymizeUserLogin(userLoginRepository, { userId });

  const user = await userRepository.get(userId);

  if (user.email) {
    await resetPasswordDemandRepository.removeAllByEmail(user.email);
  }

  await _anonymizeUser(userRepository, { user, updatedByUserId });

  await revokedUserAccessRepository.revokeAll({ userId, revokeUntil: new Date() });

  // Legacy repository. Will be removed in the quite-near future.
  await refreshTokenRepository.revokeAllByUserId({ userId });
});

async function _anonymizeUser(userRepository, { user, updatedByUserId }) {
  const anonymizedUser = user.anonymize(updatedByUserId).mapToDatabaseDto();

  // TODO: remove `lastTermsOfServiceValidatedAt: null` when the users.lastTermsOfServiceValidatedAt DB column is dropped.
  const userAttributes = { ...anonymizedUser, lastTermsOfServiceValidatedAt: null };

  await userRepository.updateUserDetailsForAdministration({ id: user.id, userAttributes }, { preventUpdatedAt: true });
}

async function _anonymizeLastApplicationConnection(lastUserApplicationConnectionsRepository, { userId }) {
  const lastUserApplicationConnections = await lastUserApplicationConnectionsRepository.findByUserId(userId);

  for (const lastUserApplicationConnection of lastUserApplicationConnections) {
    const anonymized = lastUserApplicationConnection.anonymize();
    await lastUserApplicationConnectionsRepository.upsert(anonymized);
  }
}

async function _anonymizeUserLogin(userLoginRepository, { userId }) {
  const userLogin = await userLoginRepository.findByUserId(userId);
  if (!userLogin) return;

  const anonymizedUserLogin = userLogin.anonymize();

  await userLoginRepository.update(anonymizedUserLogin, { preventUpdatedAt: true });
}
