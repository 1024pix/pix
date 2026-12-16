import { getTopic } from '../pubsub.js';

const webSocketTopic = getTopic('websocket');

/**
 * Publishes a message to the websocket clients subscribed to `path`, whichever process (web, worker) we run in.
 *
 * The message is relayed through the (Redis backed) pubsub to every web process,
 * which forwards it to its own connected sockets with `registerWebsocketRelay`.
 */
export function notifyWebsocketClients(path, message, { topic = webSocketTopic } = {}) {
  topic.publish({ path, message });
}

/**
 * To be called once in each web process: forwards relayed messages to the sockets connected to this process.
 *
 * @param {import('@hapi/hapi').Server} server - a hapi server with the nes plugin registered
 */
export function registerWebsocketRelay(server, { topic = webSocketTopic } = {}) {
  topic.subscribe(({ path, message }) => {
    server.publish(path, message);
  });
}
