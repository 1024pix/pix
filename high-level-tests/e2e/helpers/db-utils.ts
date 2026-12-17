import { Knex } from 'knex';

// @ts-expect-error getUserHashedPassword from API project
import { getUserHashedPassword } from '../../../api/db/database-builder/factory/build-authentication-method.js';
// @ts-expect-error NON_OIDC_IDENTITY_PROVIDERS from API project
import { NON_OIDC_IDENTITY_PROVIDERS } from '../../../api/src/identity-access-management/domain/constants/identity-providers.js';
// @ts-expect-error AuthenticationMethod from API project
import { AuthenticationMethod } from '../../../api/src/identity-access-management/domain/models/AuthenticationMethod.js';

export async function createUserInDB(
  {
    firstName,
    lastName,
    email,
    rawPassword,
    pixAppTosAccepted,
    pixCertifTermsOfServiceAccepted,
    shouldChangePassword = false,
    id,
  }: {
    firstName: string;
    lastName: string;
    email: string;
    rawPassword: string;
    pixAppTosAccepted: boolean;
    pixCertifTermsOfServiceAccepted: boolean;
    shouldChangePassword?: boolean;
    id?: number;
  },
  knex: Knex,
): Promise<number> {
  const someDate = new Date();
  const [{ id: userId }] = await knex('users')
    .insert({
      id,
      firstName,
      lastName,
      email,
      pixCertifTermsOfServiceAccepted,
      lang: 'fr',
      lastPixCertifTermsOfServiceValidatedAt: pixCertifTermsOfServiceAccepted ? someDate : null,
      hasSeenAssessmentInstructions: false,
      createdAt: someDate,
      updatedAt: someDate,
      emailConfirmedAt: someDate,
    })
    .returning('id');

  await knex('authentication-methods').insert({
    userId: userId,
    identityProvider: NON_OIDC_IDENTITY_PROVIDERS.PIX.code,
    authenticationComplement: new AuthenticationMethod.PixAuthenticationComplement({
      password: getUserHashedPassword(rawPassword),
      shouldChangePassword: shouldChangePassword,
    }),
    externalIdentifier: undefined,
    createdAt: someDate,
    updatedAt: someDate,
  });

  if (pixAppTosAccepted) {
    await acceptLastPixAppTosInDB(userId, knex);
  }

  return userId;
}

export async function acceptLastPixAppTosInDB(userId: number, knex: Knex) {
  const lastPixAppTos = await knex('legal-document-versions')
    .where({ service: 'pix-app', type: 'TOS' })
    .orderBy('versionAt', 'desc')
    .first();
  if (!lastPixAppTos) {
    throw new Error('No Pix App TOS legal document version found');
  }
  await knex('legal-document-version-user-acceptances').insert({
    legalDocumentVersionId: lastPixAppTos.id,
    userId,
    acceptedAt: new Date(),
  });
}

export async function createOrganizationLearnerInDB(
  {
    firstName,
    lastName,
    userId,
    birthdate,
    birthCountryCode = '100',
    birthCity = 'Perpignan',
    sex = 'F',
    organizationId,
    nationalStudentId,
    isDisabled,
  }: {
    firstName: string;
    lastName: string;
    userId?: number;
    birthdate?: string;
    birthCountryCode?: string;
    birthCity?: string;
    sex?: string;
    nationalStudentId: string;
    organizationId: number;
    isDisabled: boolean;
  },
  knex: Knex,
): Promise<number> {
  const someDate = new Date();
  const [{ id: organizationLearnerId }] = await knex('organization-learners')
    .insert({
      firstName,
      lastName,
      userId: userId ?? null,
      birthdate: birthdate ?? null,
      birthCountryCode,
      birthCity,
      sex,
      isDisabled,
      nationalStudentId,
      organizationId,
      createdAt: someDate,
      updatedAt: someDate,
    })
    .returning('*');
  return organizationLearnerId;
}

export async function createCertificationCenterInDB(
  {
    type,
    externalId,
  }: {
    type: string;
    externalId: string;
  },
  knex: Knex,
) {
  const someDate = new Date('2025-07-09');
  const [{ id }] = await knex('certification-centers')
    .insert({
      name: externalId + type,
      type,
      externalId,
      createdAt: someDate,
      createdBy: null,
      updatedAt: someDate,
      isScoBlockedAccessWhitelist: false,
      archivedAt: null,
      archivedBy: null,
    })
    .returning('id');
  return id;
}

export async function createCertificationCenterMembershipInDB(
  {
    userId,
    certificationCenterId,
  }: {
    userId: number;
    certificationCenterId: number;
  },
  knex: Knex,
) {
  const someDate = new Date('2025-07-09');
  await knex('certification-center-memberships').insert({
    userId,
    updatedByUserId: null,
    certificationCenterId,
    createdAt: someDate,
    updatedAt: someDate,
    disabledAt: null,
    isReferer: false,
    role: 'MEMBER',
    lastAccessedAt: someDate,
  });
}

export async function createCertificationCenterHabilitationInDB(
  {
    certificationCenterId,
    key,
  }: {
    certificationCenterId: number;
    key: string;
  },
  knex: Knex,
) {
  const { id: habilitationId } = await knex('complementary-certifications').select('id').where({ key }).first();
  await knex('complementary-certification-habilitations').insert({
    certificationCenterId,
    complementaryCertificationId: habilitationId,
  });
}
