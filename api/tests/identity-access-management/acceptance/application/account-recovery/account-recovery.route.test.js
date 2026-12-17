import { expect } from 'chai';

import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';

describe('Acceptance | Identity Access Management | Application | Route | account-recovery', function () {
  let server;

  beforeEach(async function () {
    server = await getServer();
  });

  describe('PATCH /api/account-recovery', function () {
    context('when user has pix authentication method', function () {
      it("proceeds to the account recover by changing user's password and email", async function () {
        // given
        const userId = databaseBuilder.factory.buildUser.withRawPassword({
          email: 'old-email@example.net',
          rawPassword: 'oldPassword',
        }).id;
        databaseBuilder.factory.buildAccountRecoveryDemand({
          temporaryKey: 'SOME_SUPER_SUPER_SUPER_SUPER_LONG_TEMPORARY_KEY',
          userId,
          oldEmail: 'old-email@example.net',
          newEmail: 'new-email@example.net',
          used: false,
        });
        await databaseBuilder.commit();
        const { authenticationComplement: userPasswordBefore } = await knex('authentication-methods')
          .select('authenticationComplement')
          .where({ userId })
          .first();

        // when
        const response = await server.inject({
          method: 'PATCH',
          url: '/api/account-recovery',
          payload: {
            data: {
              attributes: {
                'temporary-key': 'SOME_SUPER_SUPER_SUPER_SUPER_LONG_TEMPORARY_KEY',
                password: 'password123#A*',
              },
            },
          },
        });

        // then
        const { authenticationComplement: userPasswordAfter } = await knex('authentication-methods')
          .select('authenticationComplement')
          .where({ userId })
          .first();
        const { email: newUserEmail } = await knex('users').select('email').where({ id: userId }).first();
        expect(response.statusCode).to.equal(204);
        expect(newUserEmail).to.equal('new-email@example.net');
        expect(userPasswordAfter.password).to.not.equal(userPasswordBefore.password);
      });
    });

    context('when user has no pix authentication method', function () {
      it('proceeds to the account recover by create pix authentication method', async function () {
        // given
        const userWithGarAuthenticationMethod = databaseBuilder.factory.buildUser.withoutPixAuthenticationMethod();
        databaseBuilder.factory.buildAuthenticationMethod.withGarAsIdentityProvider({
          externalIdentifier: '123ABC',
          userId: userWithGarAuthenticationMethod.id,
        });
        const pixAppTos = databaseBuilder.factory.buildPixAppTos();
        databaseBuilder.factory.buildAccountRecoveryDemand({
          temporaryKey: 'SOME_SUPER_SUPER_SUPER_SUPER_LONG_TEMPORARY_KEY',
          userId: userWithGarAuthenticationMethod.id,
          oldEmail: null,
          newEmail: 'new-email@example.net',
          used: false,
        });
        await databaseBuilder.commit();

        // when
        const response = await server.inject({
          method: 'PATCH',
          url: '/api/account-recovery',
          payload: {
            data: {
              attributes: {
                'temporary-key': 'SOME_SUPER_SUPER_SUPER_SUPER_LONG_TEMPORARY_KEY',
                password: 'password123#A*',
              },
            },
          },
        });

        // then
        const userAuthenticationMethods = await knex('authentication-methods')
          .select('identityProvider')
          .where({ userId: userWithGarAuthenticationMethod.id });
        const { email: newUserEmail } = await knex('users')
          .select('email')
          .where({ id: userWithGarAuthenticationMethod.id })
          .first();
        const legalDocumentUserAcceptance = await knex('legal-document-version-user-acceptances').select('*').where({
          userId: userWithGarAuthenticationMethod.id,
          legalDocumentVersionId: pixAppTos.id,
        });
        expect(response.statusCode).to.equal(204);
        expect(newUserEmail).to.equal('new-email@example.net');
        expect(userAuthenticationMethods).to.have.deep.members([{ identityProvider: 'PIX' }]);
        expect(legalDocumentUserAcceptance).to.exist;
      });
    });
  });

  describe('GET /api/account-recovery/{temporaryKey}', function () {
    context('when account recovery demand found', function () {
      it('returns 200 http status code with serialized account recovery details', async function () {
        // given
        const temporaryKey = 'FfgpFXgyuO062nPUPwcb8Wy3KcgkqR2p2GyEuGVaNI4=';
        const userId = 1234;
        const newEmail = 'newEmail@example.net';
        const firstName = 'Gertrude';
        const username = 'gertrude.0202';

        databaseBuilder.factory.buildUser.withRawPassword({ id: userId, username, firstName });
        databaseBuilder.factory.buildAuthenticationMethod.withGarAsIdentityProvider({ userId });
        const { id } = databaseBuilder.factory.buildAccountRecoveryDemand({
          userId,
          temporaryKey,
          newEmail,
          used: false,
        });
        await databaseBuilder.commit();

        const options = {
          method: 'GET',
          url: '/api/account-recovery/' + temporaryKey,
        };

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(200);
        expect(response.result.data.id).to.equal(id.toString());
        expect(response.result.data.attributes.email).to.equal(newEmail.toLowerCase());
        expect(response.result.data.attributes['first-name']).to.equal(firstName);
        expect(response.result.data.attributes['has-gar-authentication-method']).to.be.true;
        expect(response.result.data.attributes['has-sco-username']).to.be.true;
      });
    });
  });
});
