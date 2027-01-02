import Model, { attr } from '@warp-drive/legacy/model';

export default class ExternalUserAuthenticationRequest extends Model {
  @attr() username;
  @attr() password;
  @attr() externalUserToken;
  @attr() expectedUserId;
  @attr() accessToken;
}
