import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class AuthenticatedCreditsRoute extends Route {
  @service currentUser;
  @service router;

  beforeModel() {
    if (!this.currentUser.canAccessCreditsPage) {
      this.router.replaceWith('application');
    }
  }
}
