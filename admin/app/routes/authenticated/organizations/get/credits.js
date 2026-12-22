import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class CreditsLot extends Route {
  @service store;
  @service router;

  async model() {
    const organization = await this.modelFor('authenticated.organizations.get');

    const creditsLotsPromise = this.store.query('credits-lot', { organizationId: organization.id });
    const creditsStatisticsPromise = this.store.queryRecord('organization-credits-statistic', {
      organizationId: organization.id,
    });
    const placesLotsPromise = this.store.query('organization-place', { organizationId: organization.id });

    const [creditsLots, creditsStatistics, placesLots] = await Promise.all([
      creditsLotsPromise,
      creditsStatisticsPromise,
      placesLotsPromise,
    ]);

    return {
      organization,
      creditsLots,
      creditsStatistics,
      placesLots,
    };
  }

  afterModel({ organization }) {
    if (!organization.isCreditsManagementEnabled) {
      this.router.replaceWith('authenticated.organizations.get.team');
    }
  }
}
