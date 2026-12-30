import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';

export default class AuthenticatedTeamListMembersController extends Controller {
  @service currentUser;

  @action
  async leaveCertificationCenter() {
    await this.currentUser.currentCertificationCenterMembership.destroyRecord();
  }

  @action
  async removeMember(member) {
    await member.destroyRecord();
  }
}
