import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';

export default class List extends Controller {
  @service router;

  @action
  refresh() {
    this.router.refresh('authenticated.organizations.get.places.list');
  }
}
