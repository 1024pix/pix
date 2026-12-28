import { readEvents } from './sse.js';

const DEFAULT_DELAYS = {
  retryMin: 1_000,
  retryMax: 30_000,
  // The API pings every 25 seconds: without news for longer, the connection is dead even if the browser does not know it
  silence: 60_000,
  // Safety net, should a signal be missed
  poll: 60_000,
};

/**
 * Calls `onChange` whenever the session may have changed, and keeps the stream open until `signal` is aborted.
 *
 * @param {{
 *   openStream: (signal: AbortSignal) => Promise<Response>,
 *   onChange: () => void,
 *   onConnectionChange: (isConnected: boolean) => void,
 *   onDenied: () => void,
 *   signal: AbortSignal,
 *   delays?: Partial<typeof DEFAULT_DELAYS>,
 * }} params
 */
export async function watchSession({ openStream, onChange, onConnectionChange, onDenied, signal, delays = {} }) {
  const { retryMin, retryMax, silence, poll } = { ...DEFAULT_DELAYS, ...delays };
  const pollInterval = setInterval(onChange, poll);
  signal.addEventListener('abort', () => clearInterval(pollInterval), { once: true });

  let retryDelay = retryMin;

  while (!signal.aborted) {
    const connection = new AbortController();
    const abortConnection = () => connection.abort();
    signal.addEventListener('abort', abortConnection, { once: true });
    let silenceTimeout = setTimeout(abortConnection, silence);

    try {
      const response = await openStream(connection.signal);
      if (response.status === 401 || response.status === 403) {
        clearInterval(pollInterval);
        onDenied();
        return;
      }
      if (!response.ok) throw new Error(`Unexpected status ${response.status}`);

      const onActivity = () => {
        clearTimeout(silenceTimeout);
        silenceTimeout = setTimeout(abortConnection, silence);
      };
      for await (const { event } of readEvents(response.body, { onActivity })) {
        if (event === 'ready') {
          retryDelay = retryMin;
          onConnectionChange(true);
        }
        // `ready` counts as a change: something may have happened while disconnected
        onChange();
      }
    } catch {
      // Network failure, silence or API error: retry below
    } finally {
      clearTimeout(silenceTimeout);
      signal.removeEventListener('abort', abortConnection);
    }

    if (signal.aborted) return;
    onConnectionChange(false);
    // Jitter: all the invigilators are disconnected together when the API restarts
    await wait(retryDelay * (0.5 + Math.random() / 2), signal);
    retryDelay = Math.min(retryDelay * 2, retryMax);
  }
}

function wait(delay, signal) {
  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, delay);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
  });
}
