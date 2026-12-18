import Model, { attr } from '@warp-drive/legacy/model';

export default class OrganizationCreditsStatistic extends Model {
  @attr('number') available;
  @attr('number') total;
  @attr('number') consumed;
}
