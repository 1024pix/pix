import Model, { attr } from '@warp-drive/legacy/model';

export default class ExploreIaCombinedCourseParticipationOverview extends Model {
  @attr('boolean') shouldDisplayBanner;
  @attr('number') focusedCardIndex;
  @attr('') cards;
}
