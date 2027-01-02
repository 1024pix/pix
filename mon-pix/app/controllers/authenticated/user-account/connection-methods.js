import Controller from '@ember/controller';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

export default class ConnectionMethodsController extends Controller {
  @tracked isEmailEditionMode = false;
  @tracked isPasswordEditionMode = false;
  @tracked showEmailUpdatedMessage = false;
  @tracked showPasswordUpdatedMessage = false;

  get canAddEmailConnectionMethod() {
    return this.model.accountInfo.canAddEmailConnectionMethod;
  }

  @action
  enableEmailEditionMode() {
    this.isEmailEditionMode = true;
  }

  @action
  disableEmailEditionMode() {
    this.isEmailEditionMode = false;
  }

  @action
  displayEmailUpdateMessage() {
    this.showEmailUpdatedMessage = true;
  }

  @action
  enablePasswordEditionMode() {
    this.isPasswordEditionMode = true;
  }

  @action
  disablePasswordEditionMode() {
    this.isPasswordEditionMode = false;
  }

  @action
  displayPasswordUpdatedMessage() {
    this.showPasswordUpdatedMessage = true;
  }
}
