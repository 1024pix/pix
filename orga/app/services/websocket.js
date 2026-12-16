import Service, { service } from '@ember/service';
import { Client } from '@hapi/nes/lib/client';
import ENV from 'pix-orga/config/environment';

export default class WebsocketService extends Service {
  @service session;

  #client = null;
  #connecting = null;

  get isConnected() {
    return this.#client !== null && this.#client.id !== null;
  }

  /**
   * Opens the websocket connection for the authenticated user.
   * Does nothing if the user is not authenticated or if a connection is already open or in progress.
   */
  async connect() {
    if (!this.session.isAuthenticated) return;
    if (this.isConnected) return;
    if (this.#connecting) return;

    this.#connecting = true;

    const apiHost = ENV.APP.API_HOST || window.location.origin;
    this.#client = this.createClient(`${apiHost.replace(/^http/, 'ws')}/api/nes`);

    try {
      await this.#client.connect({
        auth: {
          headers: {
            authorization: `Bearer ${this.session.data.authenticated.access_token}`,
            // The API checks the token audience against these headers (getForwardedOrigin).
            // On plain HTTP requests the proxy adds them; nes only forwards what we send here.
            'x-forwarded-proto': window.location.protocol.replace(':', ''),
            'x-forwarded-host': window.location.host,
          },
        },
      });
    } catch (error) {
      this.#client = null;
      // eslint-disable-next-line no-console
      console.error('ws initiatization error', error);
    } finally {
      this.#connecting = null;
    }
  }

  async disconnect() {
    const client = this.#client;
    this.#client = null;
    this.#connecting = null;
    if (client) await client.disconnect();
  }

  /**
   * Subscribes to a server path. The subscription is dropped on disconnect.
   * @param {string} path
   * @param {(message: unknown, flags: object) => void} handler
   */
  async subscribe(path, handler) {
    await this.connect();
    await this.#client.subscribe(path, handler);

    return () => this.#client?.unsubscribe(path, handler);
  }

  // Overridable for tests.
  createClient(url) {
    return new Client(url);
  }

  willDestroy() {
    super.willDestroy(...arguments);
    this.#client?.disconnect();
  }
}
