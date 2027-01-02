import Model, { attr } from '@warp-drive/legacy/model';

export default class QuestResult extends Model {
  // attributes
  @attr obtained;
  @attr reward;
  @attr('number') profileRewardId;
}
