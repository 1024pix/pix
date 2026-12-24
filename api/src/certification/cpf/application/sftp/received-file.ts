/** A file being uploaded. SFTP clients send chunks in parallel, so they may arrive out of order. */
export class ReceivedFile {
  readonly filename: string;
  readonly #maxSize: number;
  #chunks: { offset: number; data: Buffer }[] = [];
  #receivedSize = 0;
  #isBroken = false;

  constructor({ filename, maxSize }: { filename: string; maxSize: number }) {
    this.filename = filename;
    this.#maxSize = maxSize;
  }

  write(offset: number, data: Buffer): void {
    this.#receivedSize += data.length;
    if (this.#isBroken || this.#receivedSize > this.#maxSize) {
      // A file with a refused chunk must never be stored, even if the client goes on and closes it
      this.#isBroken = true;
      this.#chunks = [];
      throw new Error(`File is larger than ${this.#maxSize} bytes`);
    }
    this.#chunks.push({ offset, data: Buffer.from(data) });
  }

  toBuffer(): Buffer {
    if (this.#isBroken) throw new Error('File is incomplete: a chunk was refused');

    let end = 0;
    const chunks = this.#chunks.toSorted((a, b) => a.offset - b.offset);
    for (const { offset, data } of chunks) {
      if (offset !== end) throw new Error(`File is incomplete: unexpected chunk at ${offset} instead of ${end}`);
      end += data.length;
    }
    return Buffer.concat(chunks.map(({ data }) => data));
  }
}
