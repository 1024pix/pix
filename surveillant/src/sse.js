/**
 * Reads a `text/event-stream` body. `EventSource` cannot send the `Authorization` header, hence `fetch` and this parser.
 *
 * @param {ReadableStream<Uint8Array>} body
 * @param {{ onActivity?: () => void }} [options] onActivity is called for every received chunk, pings included
 * @returns {AsyncGenerator<{ event: string, data: string }>}
 */
export async function* readEvents(body, { onActivity } = {}) {
  let buffer = '';

  for await (const chunk of iterate(body.pipeThrough(new TextDecoderStream()))) {
    onActivity?.();
    // A trailing \r may be the first half of a \r\n split between two chunks
    buffer += chunk;
    const isLineEndPending = buffer.endsWith('\r');
    const complete = (isLineEndPending ? buffer.slice(0, -1) : buffer).replaceAll(/\r\n?/g, '\n');
    const blocks = complete.split('\n\n');
    buffer = blocks.pop() + (isLineEndPending ? '\r' : '');

    for (const block of blocks) {
      const message = parseBlock(block);
      if (message) yield message;
    }
  }
}

// Safari only supports async iteration of streams since recently
async function* iterate(stream) {
  const reader = stream.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function parseBlock(block) {
  let event = 'message';
  const data = [];

  for (const line of block.split('\n')) {
    const separator = line.indexOf(':');
    if (separator === 0) continue; // comment, used for pings
    const field = separator === -1 ? line : line.slice(0, separator);
    const value = separator === -1 ? '' : line.slice(separator + 1).replace(/^ /, '');
    if (field === 'event') event = value;
    if (field === 'data') data.push(value);
  }

  return data.length > 0 ? { event, data: data.join('\n') } : null;
}
