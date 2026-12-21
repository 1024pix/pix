import { REAL_PIX_SUPER_ADMIN_ID } from '../common/constants.js';
import { acceptPixAppTermsOfService } from '../common/tooling/legal-documents.js';
import {
  OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER,
  OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER_2,
  OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER_2_ORGA,
} from './constants.js';

function _buildUsers(databaseBuilder) {
  // User bare
  const userBare = databaseBuilder.factory.buildUser.withRawPassword({
    firstName: 'Justin',
    lastName: 'Compte',
    email: 'justin.compte@example.net',
  });
  acceptPixAppTermsOfService(databaseBuilder, userBare.id);

  // User with a recent lastLoggedAt and email confirmed
  const userWithLastLoggedAt = databaseBuilder.factory.buildUser.withRawPassword({
    firstName: 'Justin',
    lastName: 'Instant',
    email: 'justin.instant@example.net',
    emailConfirmedAt: new Date(),
  });
  acceptPixAppTermsOfService(databaseBuilder, userWithLastLoggedAt.id);
  databaseBuilder.factory.buildUserLogin({ userId: userWithLastLoggedAt.id, lastLoggedAt: new Date() });

  // User with an old createdAt (>1 year) and no email confirmation date
  const userWithOldCreatedAt = databaseBuilder.factory.buildUser.withRawPassword({
    createdAt: new Date('1985-10-26'),
    firstName: 'Chrono',
    lastName: 'Scaphe',
    email: 'old-created-at@example.net',
    emailConfirmedAt: null,
  });
  acceptPixAppTermsOfService(databaseBuilder, userWithOldCreatedAt.id);

  // User with an old lastLoggedAt (>1 year) and no email confirmation date
  const userWithOldLastLoggedAt = databaseBuilder.factory.buildUser.withRawPassword({
    createdAt: new Date('1985-10-26'),
    firstName: 'Chrono',
    lastName: 'Gyre',
    email: 'old-last-logged-at@example.net',
    emailConfirmedAt: null,
  });
  acceptPixAppTermsOfService(databaseBuilder, userWithOldLastLoggedAt.id);
  databaseBuilder.factory.buildUserLogin({ userId: userWithOldLastLoggedAt.id, lastLoggedAt: new Date('1985-10-26') });

  // User with a userLogin but without lastLoggedAt
  const userWithoutLastLoggedAt = databaseBuilder.factory.buildUser.withRawPassword({
    firstName: 'Justin',
    lastName: 'Login',
    email: 'without-last-logged-at@example.net',
    emailConfirmedAt: null,
  });
  acceptPixAppTermsOfService(databaseBuilder, userWithoutLastLoggedAt.id);
  databaseBuilder.factory.buildUserLogin({ userId: userWithoutLastLoggedAt.id, lastLoggedAt: null });
}

function _buildOidcUsers(databaseBuilder) {
  const classicalOidcUser = databaseBuilder.factory.buildUser({
    firstName: 'Oidc classical',
    lastName: 'OIDC',
    email: null,
    username: null,
  });
  databaseBuilder.factory.buildAuthenticationMethod.withOidcProviderAsIdentityProvider({
    userId: classicalOidcUser.id,
    identityProviderCode: OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER,
  });
  databaseBuilder.factory.buildAuthenticationMethod.withOidcProviderAsIdentityProvider({
    userId: classicalOidcUser.id,
    identityProviderCode: OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER_2,
  });
  databaseBuilder.factory.buildAuthenticationMethod.withOidcProviderAsIdentityProvider({
    userId: classicalOidcUser.id,
    identityProviderCode: OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER_2_ORGA,
  });

  const oidcUserWithEmail = databaseBuilder.factory.buildUser({
    firstName: 'Oidc with email',
    lastName: 'OIDC',
    email: 'oidc-user@example.net',
    username: null,
  });
  acceptPixAppTermsOfService(databaseBuilder, oidcUserWithEmail.id);
  databaseBuilder.factory.buildAuthenticationMethod.withOidcProviderAsIdentityProvider({
    userId: oidcUserWithEmail.id,
    identityProviderCode: OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER,
  });

  databaseBuilder.factory.buildAuthenticationMethod.withPixAsIdentityProviderAndPassword({
    userId: oidcUserWithEmail.id,
  });

  const oidcUserWithUsername = databaseBuilder.factory.buildUser({
    firstName: 'Oidc with username',
    lastName: 'OIDC',
    email: null,
    username: 'oidc-123',
  });
  databaseBuilder.factory.buildAuthenticationMethod.withOidcProviderAsIdentityProvider({
    userId: oidcUserWithUsername.id,
    identityProviderCode: OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER,
  });

  databaseBuilder.factory.buildAuthenticationMethod.withPixAsIdentityProviderAndPassword({
    userId: oidcUserWithUsername.id,
  });

  const oidcUserWithEmailAndUsername = databaseBuilder.factory.buildUser({
    firstName: 'Oidc with email and username',
    lastName: 'OIDC',
    email: 'oidc-user-email-username@example.net',
    username: 'oidc-456',
  });
  databaseBuilder.factory.buildAuthenticationMethod.withOidcProviderAsIdentityProvider({
    userId: oidcUserWithEmailAndUsername.id,
    identityProviderCode: OIDC_PROVIDER_EXAMPLE_NET_IDENTITY_PROVIDER,
  });

  databaseBuilder.factory.buildAuthenticationMethod.withPixAsIdentityProviderAndPassword({
    userId: oidcUserWithEmailAndUsername.id,
  });
}

function _buildGarUser(databaseBuilder) {
  const user = databaseBuilder.factory.buildUser.withRawPassword({
    firstName: 'Gar',
    lastName: 'User',
    email: 'gar.user@example.net',
  });
  acceptPixAppTermsOfService(databaseBuilder, user.id);

  databaseBuilder.factory.buildAuthenticationMethod.withGarAsIdentityProvider({
    userId: user.id,
  });
}

function _buildAnonymisedUser(databaseBuilder) {
  databaseBuilder.factory.buildUser({
    firstName: '(anonymised)',
    lastName: '(anonymised)',
    email: null,
    username: null,
    hasBeenAnonymised: true,
    hasBeenAnonymisedBy: REAL_PIX_SUPER_ADMIN_ID,
  });
}

export function buildUsers(databaseBuilder) {
  _buildUsers(databaseBuilder);
  _buildOidcUsers(databaseBuilder);
  _buildGarUser(databaseBuilder);
  _buildAnonymisedUser(databaseBuilder);
}
