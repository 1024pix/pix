import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class AuthenticatedRoute extends Route {
  @service currentUser;
  @service router;
  @service session;
  @service store;
  @service joinInvitation;
  @service websocket;
  @service notifications;
  #unsubscribe;

  async model() {
    if (this.currentUser.isSCOManagingStudents) {
      await this.store.findRecord('announcement', 'SCO').catch(() => null);
    }
    return null;
  }

  async beforeModel(transition) {
    this.session.requireAuthentication(transition, 'authentication.login');
    if (transition.isAborted) return;

    try {
      if (this.joinInvitation.invitation) {
        const userId = this.session.data.authenticated.user_id;
        await this.joinInvitation.acceptInvitationByUserId(userId);
      }

      await this.currentUser.load();
    } catch (error) {
      transition.abort();
      await this.session.invalidateWithError(error?.code);
      return;
    }

    const pixOrgaTermsOfServiceStatus = this.currentUser?.prescriber?.pixOrgaTermsOfServiceStatus;
    if (pixOrgaTermsOfServiceStatus !== 'accepted') {
      return this.router.replaceWith('terms-of-service');
    }
  }

  async setupController(controller, model) {
    super.setupController(controller, model);
    this.#unsubscribe = await this.websocket.subscribe(
      `/organizations/${this.currentUser.organization.id}/import-status`,
      ({ status }) => {
        if (status.endsWith('ERROR')) {
          this.notifications.sendError('Import terminé avec des erreurs');
        } else {
          this.notifications.sendSuccess('Import terminé avec succès');
        }
      },
    );
  }

  deactivate() {
    this.#unsubscribe?.();
  }
}
