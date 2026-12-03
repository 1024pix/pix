import ApplicationAdapter from './application';

export default class CombinedCourseExploreIaParticipationOverview extends ApplicationAdapter {
  urlForQuery() {
    const baseUrl = this.buildURL();
    const url = `${baseUrl}/explore-ia-combined-course-participation-overviews`;
    return url;
  }
}
