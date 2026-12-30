import Route from '@ember/routing/route';

export default class CertificationCandidateRoute extends Route {
  model() {
    return this.modelFor('authenticated.sessions.details');
  }
}
