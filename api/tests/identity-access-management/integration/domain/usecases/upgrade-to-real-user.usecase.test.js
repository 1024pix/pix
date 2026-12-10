import { expect } from 'chai';

import { NON_OIDC_IDENTITY_PROVIDERS } from '../../../../../src/identity-access-management/domain/constants/identity-providers.js';
import { User } from '../../../../../src/identity-access-management/domain/models/User.js';
import { usecases } from '../../../../../src/identity-access-management/domain/usecases/index.js';
import { UnauthorizedError } from '../../../../../src/shared/application/errors/http-errors.js';
import { EntityValidationError } from '../../../../../src/shared/domain/errors.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Integration | Identity Access Management | Domain | UseCase | upgradeToRealUser', function () {
  it('upgrades an anonymous user to a real user', async function () {
    // given
    const pixAppTos = databaseBuilder.factory.buildPixAppTos();
    const anonymousUser = databaseBuilder.factory.buildUser.anonymous();
    await databaseBuilder.commit();

    const password = 'P@ssW0rd';
    const locale = 'fr';
    const userAttributes = {
      firstName: 'First',
      lastName: 'Last',
      email: 'first.last@example.net',
      hasAcceptedLegalDocuments: true,
      locale: 'fr-FR',
    };

    // when
    const realUser = await usecases.upgradeToRealUser({
      userId: anonymousUser.id,
      userAttributes,
      password,
      hasAcceptedLegalDocuments: true,
      locale,
    });

    // then
    expect(realUser).to.be.instanceOf(User);
    expect(realUser).to.include(userAttributes);
    expect(realUser.isAnonymous).to.be.false;
    expect(realUser.lastTermsOfServiceValidatedAt).to.be.instanceOf(Date);
    expect(realUser.lastDataProtectionPolicySeenAt).to.be.instanceOf(Date);
    expect(realUser.mustValidateTermsOfService).to.be.false;

    const authenticationMethod = await knex('authentication-methods').where({ userId: realUser.id }).first();
    expect(authenticationMethod.identityProvider).to.equal(NON_OIDC_IDENTITY_PROVIDERS.PIX.code);

    const legalDocumentAcceptance = await knex('legal-document-version-user-acceptances')
      .where({ userId: realUser.id })
      .first();
    expect(legalDocumentAcceptance.legalDocumentVersionId).to.equal(pixAppTos.id);

    await expect('SendEmailJob').to.have.been.performed.withJobsCount(1);
  });

  context('when the user is not anonymous', function () {
    it('throws an UnauthorizedError', async function () {
      // given
      const realUser = databaseBuilder.factory.buildUser();
      await databaseBuilder.commit();

      // when
      const promise = usecases.upgradeToRealUser({
        userId: realUser.id,
        userAttributes: {
          firstName: 'First',
          lastName: 'Last',
          email: 'first.last@example.net',
          cgu: true,
          locale: 'fr-FR',
        },
        password: 'P@ssW0rd',
        hasAcceptedLegalDocuments: true,
        locale: 'fr',
      });

      // then
      await expect(promise).to.be.rejectedWith(UnauthorizedError, 'User must be anonymous');
    });
  });

  context('when the email already exists', function () {
    it('throws an EntityValidationError', async function () {
      // given
      const existingEmail = 'first.last@example.net';
      databaseBuilder.factory.buildUser({ email: existingEmail });
      const anonymousUser = databaseBuilder.factory.buildUser.anonymous();
      await databaseBuilder.commit();

      // when
      const promise = usecases.upgradeToRealUser({
        userId: anonymousUser.id,
        userAttributes: {
          firstName: 'First',
          lastName: 'Last',
          email: existingEmail,
          hasAcceptedLegalDocuments: true,
          locale: 'fr-FR',
        },
        password: 'P@ssW0rd',
        hasAcceptedLegalDocuments: true,
        locale: 'fr',
      });

      // then
      await expect(promise).to.be.rejectedWith(EntityValidationError);
    });
  });

  context('when the user has not accepted the legal documents', function () {
    it('throws an EntityValidationError and keeps the user anonymous', async function () {
      // given
      databaseBuilder.factory.buildPixAppTos();
      const anonymousUser = databaseBuilder.factory.buildUser.anonymous();
      await databaseBuilder.commit();

      // when
      const error = await catchErr(usecases.upgradeToRealUser)({
        userId: anonymousUser.id,
        userAttributes: {
          firstName: 'First',
          lastName: 'Last',
          email: 'first.last@example.net',
          locale: 'fr-FR',
        },
        password: 'P@ssW0rd',
        hasAcceptedLegalDocuments: false,
        locale: 'fr',
      });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
      expect(error.invalidAttributes).to.deep.equal([
        { attribute: 'hasAcceptedLegalDocuments', message: 'ACCEPT_LEGAL_DOCUMENTS' },
      ]);

      const user = await knex('users').where({ id: anonymousUser.id }).first();
      expect(user.isAnonymous).to.be.true;
      const legalDocumentAcceptance = await knex('legal-document-version-user-acceptances')
        .where({ userId: anonymousUser.id })
        .first();
      expect(legalDocumentAcceptance).to.be.undefined;
    });
  });
});
