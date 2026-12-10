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

  model() {
    return this.store.query('organization-credits-lot', {
      filter: { organizationId: this.currentUser.organization.id },
    });
  }
}
