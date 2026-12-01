import Model, { attr } from '@warp-drive/legacy/model';

export default class CombinedCourseExploreIaParticipation extends Model {
  @attr('boolean') hasExploreIAParticipation;
}
