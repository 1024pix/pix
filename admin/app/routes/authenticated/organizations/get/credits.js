import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class CreditsLot extends Route {
  @service store;
  @service router;

  async model() {
    const organization = await this.modelFor('authenticated.organizations.get');

    const creditsLots = await this.store.query('credits-lot', { organizationId: organization.id });
    const creditsStatistics = await this.store.queryRecord('organization-credits-statistic', {
      organizationId: organization.id,
    });
    return {
      organization,
      creditsLots,
      creditsStatistics,
    };
  }

  afterModel({ organization }) {
    if (!organization.isCreditsManagementEnabled) {
      this.router.replaceWith('authenticated.organizations.get.team');
    }
  }
}
