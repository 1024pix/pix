import { service } from '@ember/service';

import type CurrentDomainService from '../services/current-domain';
import ApplicationAdapter from './application';

export default class OidcIdentityProviderAdapter extends ApplicationAdapter {
  @service declare currentDomain: CurrentDomainService;

  urlForFindAll(): string {
    return this.apiUrl(`oidc/identity-providers/${this.currentDomain.getExtension()}`);
  }
}
