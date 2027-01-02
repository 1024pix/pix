import { InvalidIdentityProviderError } from '../../../shared/domain/errors.js';
import { cryptoService } from '../../../shared/domain/services/crypto-service.js';
import { PromiseUtils } from '../../../shared/infrastructure/utils/promise-utils.js';
import { oidcProviderRepository } from '../../infrastructure/repositories/oidc-provider-repository.js';
import { FwbOidcAuthenticationService } from './fwb-oidc-authentication-service.js';
import { OidcAuthenticationService } from './oidc-authentication-service.js';
import { PoleEmploiOidcAuthenticationService } from './pole-emploi-oidc-authentication-service.js';

export class OidcAuthenticationServiceRegistry {
  #isLoadingDone = false;

  /** @type {Record<string, OidcAuthenticationService[]>} */
  #oidcProviderServicesByRequestedApplication = {};
  /** @type {Record<string, OidcAuthenticationService>} */
  #readyOidcProviderServicesByIdentityProviderCode = {};

  constructor(dependencies = {}) {
    this.oidcProviderRepository = dependencies.oidcProviderRepository ?? oidcProviderRepository;
  }

  /**
   * Returns the enabled OidcAuthenticationServices for the given requestedApplication.
   *
   * @returns {Promise<OidcAuthenticationService[]>}
   */
  async getOidcProviderServicesByRequestedApplication(requestedApplication) {
    await this.#loadAllOidcProviderServices();

    const key = generateGroupByKeyForRequestedApplication(
      requestedApplication.applicationName,
      requestedApplication.applicationTld,
    );
    return this.#oidcProviderServicesByRequestedApplication[key] ?? [];
  }

  /**
   * Returns the configured OidcAuthenticationService for a given code and requestedApplication.
   *
   * @returns {Promise<OidcAuthenticationService>}
   * @throws {InvalidIdentityProviderError} there isn’t any matching OidcAuthenticationService
   * @throws {OidcError} if oidcProviderService.initializeClientConfig() throws an error
   */
  async getOidcProviderServiceByCode({ identityProviderCode, requestedApplication }) {
    await this.#loadAllOidcProviderServices();

    const key = generateGroupByKeyForIdentityProviderCode(
      identityProviderCode,
      requestedApplication.applicationName,
      requestedApplication.applicationTld,
    );
    let oidcProviderService = this.#readyOidcProviderServicesByIdentityProviderCode[key];
    if (oidcProviderService) {
      return oidcProviderService;
    }

    const oidcProviderServices = await this.getOidcProviderServicesByRequestedApplication(requestedApplication);
    oidcProviderService = oidcProviderServices.find((service) => identityProviderCode === service.code);
    if (!oidcProviderService) {
      throw new InvalidIdentityProviderError(identityProviderCode);
    }

    await oidcProviderService.initializeClientConfig();
    this.#readyOidcProviderServicesByIdentityProviderCode[key] = oidcProviderService;

    return oidcProviderService;
  }

  async testOnly_reset(someOidcProviderServices) {
    this.#isLoadingDone = false;
    this.#oidcProviderServicesByRequestedApplication = {};
    this.#readyOidcProviderServicesByIdentityProviderCode = {};

    if (someOidcProviderServices) {
      await this.#loadAllOidcProviderServices(someOidcProviderServices);
    }
  }

  async #loadAllOidcProviderServices(someOidcProviderServices) {
    if (this.#isLoadingDone) {
      return;
    }

    let oidcProviderServices;
    if (someOidcProviderServices) {
      oidcProviderServices = Array.from(someOidcProviderServices);
    } else {
      const oidcProviders = await this.oidcProviderRepository.findAllOidcProviders();

      oidcProviderServices = await PromiseUtils.mapSeries(oidcProviders, async (oidcProvider) => {
        await oidcProvider.decryptClientSecret(cryptoService);
        switch (oidcProvider.identityProvider) {
          case 'FWB':
            return new FwbOidcAuthenticationService(oidcProvider);
          case 'POLE_EMPLOI':
            return new PoleEmploiOidcAuthenticationService(oidcProvider);
          default:
            return new OidcAuthenticationService(oidcProvider);
        }
      });
    }

    const enabledOidcProviderServices = oidcProviderServices.filter(
      (oidcProviderService) => oidcProviderService.isEnabled,
    );

    this.#oidcProviderServicesByRequestedApplication = Object.groupBy(
      enabledOidcProviderServices,
      (oidcProviderService) =>
        generateGroupByKeyForRequestedApplication(oidcProviderService.application, oidcProviderService.applicationTld),
    );

    this.#isLoadingDone = true;
  }
}

function generateGroupByKeyForRequestedApplication(application, applicationTld) {
  return application + applicationTld;
}

function generateGroupByKeyForIdentityProviderCode(identityProviderCode, application, applicationTld) {
  return `${identityProviderCode}-${application}${applicationTld}`;
}
