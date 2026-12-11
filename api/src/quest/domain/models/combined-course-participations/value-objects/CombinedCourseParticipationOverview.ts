import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../constants.js';

type CombinedCourseParticipationOverviewArgs = {
  index?: number;
  status?: string;
  title: string;
  icon: string;
  durationSpan: string;
  code: string;
  combinedCourseId: number;
};

export class CombinedCourseParticipationOverview {
  index?: number;
  status?: string;
  title: string;
  icon: string;
  durationSpan: string;
  code: string;
  combinedCourseId: number;

  constructor({
    index,
    status = ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
    title,
    icon,
    durationSpan,
    code,
    combinedCourseId,
  }: CombinedCourseParticipationOverviewArgs) {
    this.index = index;
    this.status = status;
    this.title = title;
    this.icon = icon;
    this.durationSpan = durationSpan;
    this.code = code;
    this.combinedCourseId = combinedCourseId;
  }
}
