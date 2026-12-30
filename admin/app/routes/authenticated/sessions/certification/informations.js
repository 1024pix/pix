import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class CertificationInformationsRoute extends Route {
  @service store;

  async model() {
    const certification = await this.modelFor('authenticated.sessions.certification').reload();
    const session = await this.store.findRecord('session', certification.sessionId);
    const certificationIssueReports = await certification.certificationIssueReports;
    return {
      session,
      certification,
      certificationIssueReports,
    };
  }

  setupController(controller, model) {
    super.setupController(...arguments);
    controller.certificationId = model.certification.id;
    controller.certificationStatus = model.certification.status;
  }
}
