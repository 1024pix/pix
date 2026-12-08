import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';

class SessionDetailsModel {
  @tracked certificationCandidates;

  constructor({ session, certificationCandidates, loadCertificationCandidates }) {
    this.session = session;
    this.certificationCandidates = certificationCandidates;
    this.loadCertificationCandidates = loadCertificationCandidates;
  }

  async reloadCertificationCandidate() {
    this.certificationCandidates = await this.loadCertificationCandidates();
  }
}

export default class SessionsDetailsRoute extends Route {
  @service currentUser;
  @service store;

  beforeModel() {
    this.currentUser.checkRestrictedAccess();
  }

  async model(params) {
    const session = await this.store.findRecord('session', params.session_id);
    const loadCertificationCandidates = () =>
      this.store.query('certification-candidate', {
        sessionId: params.session_id,
      });
    const certificationCandidates = await loadCertificationCandidates();

    return new SessionDetailsModel({
      session,
      certificationCandidates,
      loadCertificationCandidates,
    });
  }

  afterModel(model) {
    this.currentUser.updateCurrentCertificationCenter(model.session.certificationCenterId);
  }
}
