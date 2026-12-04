import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class CertificationCandidateRoute extends Route {
  @service currentUser;

  model() {
    return this.modelFor('authenticated.sessions.details');
  }
}
