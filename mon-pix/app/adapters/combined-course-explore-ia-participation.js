import ApplicationAdapter from './application';

export default class CombinedCourseExploreIaParticipation extends ApplicationAdapter {
  urlForQuery() {
    const baseUrl = this.buildURL();
    const url = `${baseUrl}/combined-course-participations`;
    return url;
  }
}
