import { expect } from 'chai';

import { oidcProviderRepository } from '../../../../../src/identity-access-management/infrastructure/repositories/oidc-provider-repository.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';

describe('Integration | Identity Access Management | Infrastructure | Repositories | OidcProvider', function () {
  describe('#save', function () {
    context('when the OidcProvider doesn’t already exist', function () {
      it('stores an OIDC Provider in the database', async function () {
        // given
        const oidcProviderProperties = {
          accessTokenLifespan: '7d',
          claimMapping: {
            firstName: ['given_name'],
            lastName: ['usual_name'],
            externalIdentityId: ['sub'],
          },
          claimsToStore: 'email,employeeNumber',
          clientId: 'client',
          encryptedClientSecret: '#%@!!!!!!!!!!!!!',
          shouldCloseSession: true,
          identityProvider: 'OIDC_EXAMPLE_NET',
          openidConfigurationUrl: 'https://oidc.example.net/.well-known/openid-configuration',
          organizationName: 'OIDC Example',
          redirectUri: 'https://app.dev.pix.org/connexion/oidc-example-net',
          scope: 'openid profile',
          slug: 'oidc-example-net',
          source: 'oidcexamplenet',
          isVisible: true,
        };

        // when
        const savedOidcProvider = await oidcProviderRepository.save(oidcProviderProperties);

        // then
        const oidcProvider = await knex('oidc-providers').where({ identityProvider: 'OIDC_EXAMPLE_NET' }).first();
        expect(oidcProvider.id).to.equal(savedOidcProvider[0].id);
        expect(oidcProvider).to.deep.contain(oidcProviderProperties);
      });
    });

    context('when the OidcProvider already exists', function () {
      it('updates this OIDC Provider in the database', async function () {
        // given
        const oidcProviderProperties = await databaseBuilder.factory.buildOidcProvider({
          accessTokenLifespan: '7d',
          clientId: 'client',
          clientSecret: 'plainTextSecret',
          shouldCloseSession: true,
          identityProvider: 'OIDC_EXAMPLE_NET',
          openidConfigurationUrl: 'https://oidc.example.net/.well-known/openid-configuration',
          organizationName: 'OIDC Example',
          redirectUri: 'https://app.dev.pix.org/connexion/oidc-example-net',
          scope: 'openid profile',
          slug: 'oidc-example-net',
          source: 'oidcexamplenet',
        });
        await databaseBuilder.commit();

        Object.assign(oidcProviderProperties, {
          clientId: 'client2',
          encryptedClientSecret: '#%@!!!!!!!!!!!!!',
        });
        delete oidcProviderProperties.id;

        // when
        await oidcProviderRepository.save(oidcProviderProperties);

        // then
        const oidcProviders = await knex('oidc-providers').select();
        expect(oidcProviders).lengthOf(1);
        const oidcProvider = oidcProviders[0];
        expect(oidcProvider.identityProvider).to.equal(oidcProviderProperties.identityProvider);
        expect(oidcProvider).to.have.property('clientId', 'client2');
        expect(oidcProvider).to.have.property('encryptedClientSecret', '#%@!!!!!!!!!!!!!');
      });
    });
  });

  describe('#findAllIdentityProviders', function () {
    it('gets all OIDC Providers from the database', async function () {
      // given
      const oidcProvider1Properties = {
        accessTokenLifespan: '7d',
        idTokenLifespan: '7d',
        clientId: 'client',
        clientSecret: '#%@!!!!!!!!!!!!!',
        shouldCloseSession: true,
        identityProvider: 'OIDC_EXAMPLE1',
        openidConfigurationUrl: 'https://oidc.example1.net/.well-known/openid-configuration',
        organizationName: 'OIDC Example',
        redirectUri: 'https://app.dev.pix.org/connexion/oidc-example-net',
        scope: 'openid profile',
        slug: 'oidc-example-net',
        source: 'oidcexamplenet',
      };
      const oidcProvider2Properties = {
        accessTokenLifespan: '7d',
        idTokenLifespan: '7d',
        clientId: 'client',
        clientSecret: '#%@????????????????',
        shouldCloseSession: true,
        identityProvider: 'OIDC_EXAMPLE2',
        openidConfigurationUrl: 'https://oidc.example2.net/.well-known/openid-configuration',
        organizationName: 'OIDC Example',
        redirectUri: 'https://app.dev.pix.org/connexion/oidc-example-net',
        scope: 'openid profile',
        slug: 'oidc-example-net',
        source: 'oidcexamplenet',
      };
      await databaseBuilder.factory.buildOidcProvider(oidcProvider1Properties);
      await databaseBuilder.factory.buildOidcProvider(oidcProvider2Properties);
      await databaseBuilder.commit();

      // when
      const oidcProviders = await oidcProviderRepository.findAllOidcProviders();

      // then
      expect(oidcProviders).to.have.lengthOf(2);
      const oidcIdentityProviders = oidcProviders.map(({ identityProvider }) => identityProvider);
      expect(oidcIdentityProviders).to.deep.equal(['OIDC_EXAMPLE1', 'OIDC_EXAMPLE2']);
    });
  });
});
