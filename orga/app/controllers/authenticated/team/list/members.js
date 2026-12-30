import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';

export default class MembersController extends Controller {
  @service currentUser;
  @service store;
  @service router;

  @action
  async removeMembership(membership) {
    membership.organization = this.currentUser.organization;
    await membership.save({ adapterOptions: { disable: true } });
    this.router.refresh('authenticated.team.list');
  }

  @action
  async leaveOrganization() {
    await this.store.adapterFor('membership').leaveOrganization(this.currentUser.organization.id);
  }
}
