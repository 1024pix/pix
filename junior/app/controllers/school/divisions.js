import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';

export default class Divisions extends Controller {
  @service router;

  @action
  refreshModel() {
    this.router.refresh('school');
  }
}
