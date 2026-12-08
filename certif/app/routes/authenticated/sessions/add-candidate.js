import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class AuthenticatedSessionsAddCandidateRoute extends Route {
  @service currentUser;
  @service router;
  @service store;

  beforeModel() {
    this.currentUser.checkRestrictedAccess();
  }

  async model(params) {
    const session = await this.store.findRecord('session', params.session_id);

    if (!session.canEnrolCandidates) {
      return this.router.replaceWith('authenticated.sessions');
    }

    let countries = this.store.peekAll('country');
    if (countries.length === 0) {
      countries = await this.store.findAll('country');
    }

    return { session, countries };
  }

  afterModel(model) {
    this.currentUser.updateCurrentCertificationCenter(model.session.certificationCenterId);

    if (this.currentUser.currentAllowedCertificationCenterAccess.isScoManagingStudents) {
      return this.router.replaceWith('authenticated.sessions.details.certification-candidates', model.session.id);
    }
  }
}
