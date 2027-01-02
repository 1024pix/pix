// eslint-disable-next-line n/no-unsupported-features/node-builtins
import { locks } from 'node:worker_threads';

import { InvalidIdentityProviderError } from '../../../shared/domain/errors.js';
import { OidcError } from '../../../shared/domain/errors.js';
import { cryptoService } from '../../../shared/domain/services/crypto-service.js';
import { child, SCOPES } from '../../../shared/infrastructure/utils/logger.js';
import { PromiseUtils } from '../../../shared/infrastructure/utils/promise-utils.js';
import { oidcProviderRepository } from '../../infrastructure/repositories/oidc-provider-repository.js';
import { FwbOidcAuthenticationService } from './fwb-oidc-authentication-service.js';
import { OidcAuthenticationService } from './oidc-authentication-service.js';
import { PoleEmploiOidcAuthenticationService } from './pole-emploi-oidc-authentication-service.js';

const LOCK_REQUEST_TIMEOUT = 5000; // 5s in ms
const LOADALL_LOCKNAME = 'loadAllOidcProviderServices';

const logger = child('iam:user-service', { event: SCOPES.IAM });

export class OidcAuthenticationServiceRegistry {
  /** @type {OidcAuthenticationService[] | null} */
  #allOidcProviderServices = null;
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

  async testOnly_reset(oidcProviderServices) {
    this.#allOidcProviderServices = null;
    this.#oidcProviderServicesByRequestedApplication = {};
    this.#readyOidcProviderServicesByIdentityProviderCode = {};

    if (oidcProviderServices) {
      await this.#loadAllOidcProviderServices(oidcProviderServices);
    }
  }

  async #loadAllOidcProviderServices(oidcProviderServices) {
    if (this.#allOidcProviderServices) {
      return;
    }

    try {
      await locks.request(LOADALL_LOCKNAME, { signal: AbortSignal.timeout(LOCK_REQUEST_TIMEOUT) }, async () => {
        // The lock has been acquired.
        // eslint-disable-next-line no-console
        console.log('lock loadAllOidcProviderServices has been acquired↑↑↑');

        // For lock requests queued before #oidcProviderServicesByRequestedApplication was initialized
        if (this.#oidcProviderServicesByRequestedApplication) {
          return;
        }

        if (oidcProviderServices) {
          this.#allOidcProviderServices = oidcProviderServices;
        } else {
          const oidcProviders = await this.oidcProviderRepository.findAllOidcProviders();

          this.#allOidcProviderServices = await PromiseUtils.mapSeries(oidcProviders, async (oidcProvider) => {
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

        const enabledOidcProviderServices = this.#allOidcProviderServices.filter(
          (oidcProviderService) => oidcProviderService.isEnabled,
        );

        this.#oidcProviderServicesByRequestedApplication = Object.groupBy(
          enabledOidcProviderServices,
          (oidcProviderService) =>
            generateGroupByKeyForRequestedApplication(
              oidcProviderService.application,
              oidcProviderService.applicationTld,
            ),
        );
      });
    } catch (error) {
      logger.error(error, 'Error during #loadAllOidcProviderServices');

      throw new OidcError({ message: 'Error during #loadAllOidcProviderServices' });
    }

    // The lock has been released here.
    // eslint-disable-next-line no-console
    console.log('lock loadAllOidcProviderServices has been released↓↓↓');
  }
}

function generateGroupByKeyForRequestedApplication(application, applicationTld) {
  return application + applicationTld;
}

function generateGroupByKeyForIdentityProviderCode(identityProviderCode, application, applicationTld) {
  return `${identityProviderCode}-${application}${applicationTld}`;
}
