import Service, { service } from '@ember/service';
import { cancelPoll, cancelTask, getTimeoutOrTestFallback, pollTask, runTask } from 'ember-lifeline';
import ENV from 'pix-certif/config/environment';

export default class BannerPollingService extends Service {
  @service store;

  #pollingStopped = true;
  #poller = null;
  #nextPoll = null;

  get pollToken() {
    return this.#poller;
  }

  async start() {
    if (!this.#pollingStopped) return;
    this.#pollingStopped = false;

    this.#poller = pollTask(this, async (next) => {
      if (this.#pollingStopped) return;
      try {
        await this.store.findRecord('information-banner', `${ENV.APP.APPLICATION_NAME}`, {
          reload: true,
        });
        this.#nextPoll = runTask(
          this,
          next,
          getTimeoutOrTestFallback(ENV.APP.INFORMATION_BANNER_POLLING_TIME, { timeout: 0 }),
        );
      } catch {
        this.stop();
      }
    });
    return await this.store.findRecord('information-banner', `${ENV.APP.APPLICATION_NAME}`, {
      reload: true,
    });
  }

  stop() {
    cancelPoll(this, this.#poller);
    cancelTask(this, this.#nextPoll);
    this.#pollingStopped = true;
  }
}
