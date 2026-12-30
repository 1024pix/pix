import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';

export default class ListController extends Controller {
  @service router;

  get roles() {
    const roles = ['SUPER_ADMIN', 'CERTIF', 'METIER', 'SUPPORT'];
    return roles.map((role) => ({ value: role, label: role }));
  }

  @action
  refresh() {
    this.router.refresh('authenticated.team.list');
  }
}
