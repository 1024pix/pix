import Model, { attr } from '@warp-drive/legacy/model';

export default class OrganizationLearner extends Model {
  @attr('number') organizationId;
  @attr() reconciliationInfos;
}
