import { expect } from 'chai';

import { User } from '../../../../../src/identity-access-management/domain/models/User.js';
import { usecases } from '../../../../../src/identity-access-management/domain/usecases/index.js';
import { EntityValidationError } from '../../../../../src/shared/domain/errors.js';
import { getI18n } from '../../../../../src/shared/infrastructure/i18n/i18n.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Integration | Identity Access Management | Domain | UseCase | create-user', function () {
  it('returns the saved user', async function () {
    // given
    const pixAppTos = databaseBuilder.factory.buildPixAppTos();
    await databaseBuilder.commit();

    const expectedUserData = {
      firstName: 'First',
      lastName: 'Last',
      email: 'first.last@example.net',
    };
    const userData = {
      ...expectedUserData,
      hasAcceptedLegalDocuments: true,
    };
    const user = new User(userData);
    const password = 'P@ssW0rd';

    // when
    const savedUser = await usecases.createUser({
      password,
      user,
      hasAcceptedLegalDocuments: true,
      i18n: getI18n(),
    });

    // then
    expect(savedUser).to.be.instanceOf(User);
    expect(savedUser).to.include(expectedUserData);
    expect(savedUser).to.have.property('lastDataProtectionPolicySeenAt').that.is.instanceOf(Date);

    const legalDocumentAcceptance = await knex('legal-document-version-user-acceptances')
      .where({ userId: savedUser.id })
      .first();
    expect(legalDocumentAcceptance.legalDocumentVersionId).to.equal(pixAppTos.id);
  });

  context('when the user has not accepted the legal documents', function () {
    it('throws an EntityValidationError and does not create the user', async function () {
      // given
      databaseBuilder.factory.buildPixAppTos();
      await databaseBuilder.commit();

      const user = new User({ firstName: 'First', lastName: 'Last', email: 'first.last@example.net' });

      // when
      const error = await catchErr(usecases.createUser)({
        password: 'P@ssW0rd',
        user,
        hasAcceptedLegalDocuments: false,
        i18n: getI18n(),
      });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
      expect(error.invalidAttributes).to.deep.equal([
        { attribute: 'hasAcceptedLegalDocuments', message: 'ACCEPT_LEGAL_DOCUMENTS' },
      ]);

      const createdUser = await knex('users').where({ email: 'first.last@example.net' }).first();
      expect(createdUser).to.be.undefined;
    });
  });
});
