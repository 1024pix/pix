import { service } from '@ember/service';
import Model, { attr } from '@warp-drive/legacy/model';

export default class OidcIdentityProvider extends Model {
  @service url;

  @attr() code;
  @attr() application;
  @attr() applicationTld;
  @attr() organizationName;
  @attr() slug;
  @attr() shouldCloseSession;
  @attr() source;
}
