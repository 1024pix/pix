import Service from '@ember/service';

const PIX_APP_APPLICATION_NAME = 'app';

/**
 * Stubs the oidcIdentityProviders service.
 *
 * @param {Object} owner - The owner object.
 * @returns {Service} The stubbed oidcIdentityProviders service.
 */
export function stubOidcIdentityProvidersService(owner, { oidcIdentityProviders = [] } = {}) {
  class OidcProvidersServiceStub extends Service {
    constructor() {
      super();
      this.oidcIdentityProviders = oidcIdentityProviders || [];

      this.oidcIdentityProviders.forEach((oidcIdentityProvider) => {
        this[oidcIdentityProvider.id] = oidcIdentityProvider;
      });
    }

    get list() {
      return this.oidcIdentityProviders;
    }

    get hasIdentityProviders() {
      return this.oidcIdentityProviders.length > 0;
    }

    get identityProvidersForPixApp() {
      return this.list.filter((identityProvider) => identityProvider.application == PIX_APP_APPLICATION_NAME);
    }

    findByCode(identityProviderCode) {
      return this.list.find((oidcProvider) => oidcProvider.code === identityProviderCode);
    }

    findBySlug(identityProviderSlug) {
      return this.list.find((oidcProvider) => oidcProvider.slug === identityProviderSlug);
    }

    loadAllAvailableIdentityProviders() {
      return Promise.resolve();
    }

    loadReadyIdentityProviders() {
      return Promise.resolve();
    }
  }

  owner.unregister('service:oidcIdentityProviders');
  owner.register('service:oidcIdentityProviders', OidcProvidersServiceStub);
  return owner.lookup('service:oidcIdentityProviders');
}
