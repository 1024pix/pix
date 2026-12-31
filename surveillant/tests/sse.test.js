import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readEvents } from '../src/sse.js';

async function read(...chunks) {
  const events = [];
  const body = ReadableStream.from(chunks.map((chunk) => new TextEncoder().encode(chunk)));
  for await (const event of readEvents(body)) events.push(event);
  return events;
}

test('reads events split across chunks', async () => {
  assert.deepEqual(await read('event: rea', 'dy\ndata: {}\n', '\nevent: session-updated\ndata: {}\n\n'), [
    { event: 'ready', data: '{}' },
    { event: 'session-updated', data: '{}' },
  ]);
});

test('supports CRLF, even split between two chunks', async () => {
  assert.deepEqual(await read('event: ready\r', '\ndata: {}\r', '\n\r', '\n'), [{ event: 'ready', data: '{}' }]);
});

test('ignores pings and events without data', async () => {
  assert.deepEqual(await read(': ping\n\n', 'event: ready\n\n'), []);
});
