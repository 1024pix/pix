import { action } from '@ember/object';
import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class UserDashboard extends Route {
  @service store;
  @service currentUser;

  async model() {
    const user = this.currentUser.user;
    const queryParams = {
      userId: user.id,
      'filter[states]': ['ONGOING'],
    };
    const campaignParticipationOverviews = await this.store.query('campaign-participation-overview', queryParams);
    const combinedCourseParticipationsForExploreIA = await this.store.queryRecord(
      'explore-ia-combined-course-participation-overview',
      {},
    );

    const profile = await user.belongsTo('profile').reload();
    const scorecards = profile.scorecards;

    return {
      campaignParticipationOverviews,
      combinedCourseParticipationsForExploreIA,
      scorecards,
    };
  }

  @action
  loading(transition) {
    return transition?.from?.name.startsWith('assessments.');
  }
}
