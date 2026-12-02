import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';

async function* generateBrokenBody(storedBody) {
  yield storedBody.subarray(0, Math.floor(storedBody.length / 2));
  throw new Error('ECONNRESET');
}

/**
 * In-memory stand-in for `@aws-sdk/client-s3` and `@aws-sdk/lib-storage`, for tests.
 * @param {{ pageSize?: number, brokenKeys?: string[] }} [options]
 *   - pageSize: keys per ListObjectsV2 page, small to exercise pagination
 *   - brokenKeys: keys whose body stream fails halfway, like a network reset
 */
export function createFakeS3({ pageSize = 2, brokenKeys = [] } = {}) {
  const objects = new Map();
  const clientConfigurations = [];

  class GetObjectCommand {
    constructor(input) {
      this.input = input;
    }

    execute() {
      const storedObject = objects.get(this.input.Key);
      if (!storedObject) {
        throw Object.assign(new Error(`NoSuchKey: ${this.input.Key}`), { name: 'NoSuchKey' });
      }
      const body = brokenKeys.includes(this.input.Key)
        ? Readable.from(generateBrokenBody(storedObject.body))
        : Readable.from([storedObject.body]);
      body.transformToString = async () => storedObject.body.toString('utf8');
      return { Body: body };
    }
  }

  class ListObjectsV2Command {
    constructor(input) {
      this.input = input;
    }

    execute() {
      const matchingKeys = [...objects.keys()].filter((key) => key.startsWith(this.input.Prefix ?? '')).toSorted();
      const start = Number(this.input.ContinuationToken ?? 0);
      const pageKeys = matchingKeys.slice(start, start + pageSize);
      const isTruncated = start + pageSize < matchingKeys.length;
      return {
        Contents: pageKeys.length > 0 ? pageKeys.map((Key) => ({ Key })) : undefined,
        IsTruncated: isTruncated,
        NextContinuationToken: isTruncated ? String(start + pageSize) : undefined,
      };
    }
  }

  class S3Client {
    constructor(configuration) {
      clientConfigurations.push(configuration);
    }

    async send(command) {
      return command.execute();
    }
  }

  class Upload {
    constructor({ params }) {
      this.params = params;
    }

    async done() {
      const { Key, Body, ContentType } = this.params;
      const body = typeof Body === 'string' ? Buffer.from(Body, 'utf8') : await buffer(Body);
      objects.set(Key, { body, contentType: ContentType });
      return { Key };
    }
  }

  return {
    dependencies: { clientS3: { S3Client, GetObjectCommand, ListObjectsV2Command }, libStorage: { Upload } },
    objects,
    clientConfigurations,
  };
}
