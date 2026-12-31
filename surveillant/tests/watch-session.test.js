import assert from 'node:assert/strict';
import { test } from 'node:test';

import { watchSession } from '../src/watch-session.js';

const delays = { retryMin: 1, retryMax: 5, silence: 50, poll: 10_000 };
const READY = 'event: ready\ndata: {}\n\n';

function endedStream() {
  return new Response(READY);
}

function silentStream(signal) {
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(READY));
        signal.addEventListener('abort', () => controller.error(signal.reason));
      },
    }),
  );
}

function watch(openStream) {
  const watcher = new AbortController();
  const calls = { change: 0, denied: 0, connection: [] };
  const done = watchSession({
    openStream: (signal) => openStream(signal, watcher),
    onChange: () => calls.change++,
    onConnectionChange: (isConnected) => calls.connection.push(isConnected),
    onDenied: () => calls.denied++,
    signal: watcher.signal,
    delays,
  });
  return done.then(() => calls);
}

test('reconnects after a normal end and after a network failure, and reloads each time', async () => {
  let attempts = 0;
  const calls = await watch(async (signal, watcher) => {
    attempts++;
    if (attempts === 2) throw new TypeError('Failed to fetch');
    if (attempts === 4) {
      watcher.abort();
      throw signal.reason;
    }
    return endedStream();
  });

  assert.equal(calls.change, 2);
  assert.deepEqual(calls.connection, [true, false, false, true, false]);
});

test('reconnects when the stream stays silent', async () => {
  let attempts = 0;
  const calls = await watch(async (signal, watcher) => {
    attempts++;
    if (attempts === 2) {
      watcher.abort();
      throw signal.reason;
    }
    return silentStream(signal);
  });

  assert.equal(attempts, 2);
  assert.deepEqual(calls.connection, [true, false]);
});

test('stops when the access is denied', async () => {
  const calls = await watch(async () => new Response(null, { status: 403 }));

  assert.equal(calls.denied, 1);
});
