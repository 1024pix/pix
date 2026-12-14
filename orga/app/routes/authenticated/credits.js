import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class AuthenticatedCreditsRoute extends Route {
  @service currentUser;
  @service router;
  @service store;

  beforeModel() {
    if (!this.currentUser.canAccessCreditsPage) {
      this.router.replaceWith('application');
    }
  }

  async model() {
    const filter = { organizationId: this.currentUser.organization.id };
    const [creditsLots, placesLots] = await Promise.all([
      this.store.query('organization-credits-lot', { filter }),
      this.store.query('organization-places-lot', { filter }),
    ]);
    return { creditsLots, placesLots };
  }
}
