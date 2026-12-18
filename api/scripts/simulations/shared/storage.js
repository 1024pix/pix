import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip, createGzip } from 'node:zlib';

import * as clientS3 from '@aws-sdk/client-s3';
import * as libStorage from '@aws-sdk/lib-storage';

export const STORAGE_ENVIRONMENT_VARIABLES = Object.freeze({
  accessKeyId: 'DIAG_NEXTGEN_STORAGE_ACCESS_KEY_ID',
  secretAccessKey: 'DIAG_NEXTGEN_STORAGE_SECRET_ACCESS_KEY',
  endpoint: 'DIAG_NEXTGEN_STORAGE_ENDPOINT',
  region: 'DIAG_NEXTGEN_STORAGE_REGION',
  bucket: 'DIAG_NEXTGEN_STORAGE_BUCKET_NAME',
});

const CONTENT_TYPES = Object.freeze({
  json: 'application/json; charset=utf-8',
  html: 'text/html; charset=utf-8',
  gzip: 'application/gzip',
});

/**
 * Bucket configuration read from the environment; lists every missing variable.
 * @param {Record<string, string|undefined>} environment
 * @returns {{ accessKeyId: string, secretAccessKey: string, endpoint: string, region: string, bucket: string }}
 */
export function readStorageConfiguration(environment) {
  const missingVariables = Object.values(STORAGE_ENVIRONMENT_VARIABLES).filter((name) => !environment[name]);
  if (missingVariables.length > 0) {
    throw new Error(`Missing bucket environment variables: ${missingVariables.join(', ')}`);
  }
  return Object.fromEntries(
    Object.entries(STORAGE_ENVIRONMENT_VARIABLES).map(([field, name]) => [field, environment[name]]),
  );
}

/**
 * @param {AsyncIterable<object>|Iterable<object>} records
 * @returns {AsyncGenerator<string>} one JSON line per record
 */
export async function* toJsonLines(records) {
  for await (const record of records) {
    yield `${JSON.stringify(record)}\n`;
  }
}

/**
 * Lines of a stream of UTF-8 chunks; a chunk may end in the middle of a line or of a character.
 * Unlike readline, an error of the stream rejects the iteration.
 * @param {AsyncIterable<Buffer|string>} chunks
 * @returns {AsyncGenerator<string>}
 */
export async function* splitLines(chunks) {
  const decoder = new StringDecoder('utf8');
  let pendingText = '';
  for await (const chunk of chunks) {
    const lines = (pendingText + decoder.write(chunk)).split('\n');
    pendingText = lines.pop();
    yield* lines;
  }
  const lastLine = pendingText + decoder.end();
  if (lastLine !== '') {
    yield lastLine;
  }
}

/**
 * Client of the simulation bucket.
 * @param {object} params
 * @param {{ accessKeyId: string, secretAccessKey: string, endpoint: string, region: string, bucket: string }} params.configuration
 * @param {{ clientS3: object, libStorage: object }} [params.dependencies]
 */
export function createSimulationStorage({ configuration, dependencies = { clientS3, libStorage } }) {
  const { accessKeyId, secretAccessKey, endpoint, region, bucket } = configuration;
  const s3Client = new dependencies.clientS3.S3Client({
    credentials: { accessKeyId, secretAccessKey },
    endpoint,
    region,
    forcePathStyle: true,
  });

  function upload({ key, body, contentType }) {
    return new dependencies.libStorage.Upload({
      client: s3Client,
      params: { Bucket: bucket, Key: key, Body: body, ContentType: contentType },
    }).done();
  }

  async function getBody(key) {
    const { Body } = await s3Client.send(new dependencies.clientS3.GetObjectCommand({ Bucket: bucket, Key: key }));
    return Body;
  }

  return {
    async uploadJson({ key, value }) {
      await upload({ key, body: `${JSON.stringify(value, null, 2)}\n`, contentType: CONTENT_TYPES.json });
    },

    async uploadHtml({ key, html }) {
      await upload({ key, body: html, contentType: CONTENT_TYPES.html });
    },

    /**
     * Streams records as gzip-compressed JSON lines, without writing to disk.
     * @param {{ key: string, records: AsyncIterable<object>|Iterable<object> }} params
     */
    async uploadJsonLinesGzip({ key, records }) {
      const compressedStream = createGzip();
      // pipeline (not pipe) destroys the compressed stream when the records fail, so the upload fails instead of hanging
      pipeline(Readable.from(toJsonLines(records)), compressedStream).catch((error) => compressedStream.destroy(error));
      await upload({ key, body: compressedStream, contentType: CONTENT_TYPES.gzip });
    },

    /**
     * Every key under a prefix, following pagination (no 1,000 keys limit).
     * @param {{ prefix: string }} params
     * @returns {Promise<string[]>}
     */
    async listKeys({ prefix }) {
      const keys = [];
      let continuationToken;
      do {
        const page = await s3Client.send(
          new dependencies.clientS3.ListObjectsV2Command({
            Bucket: bucket,
            Prefix: prefix,
            ContinuationToken: continuationToken,
          }),
        );
        keys.push(...(page.Contents ?? []).map(({ Key }) => Key));
        continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (continuationToken);
      return keys;
    },

    async readText({ key }) {
      const body = await getBody(key);
      return body.transformToString();
    },

    async readJson({ key }) {
      const body = await getBody(key);
      return JSON.parse(await body.transformToString());
    },

    /**
     * Reads gzip-compressed JSON lines as a stream, one record at a time.
     * @param {{ key: string }} params
     * @returns {AsyncGenerator<object>}
     */
    async *readJsonLinesGzip({ key }) {
      const body = await getBody(key);
      const decompressedStream = createGunzip();
      // pipeline (not pipe) destroys the decompressed stream when the bucket stream fails, so the read fails instead of hanging
      pipeline(body, decompressedStream).catch((error) => decompressedStream.destroy(error));
      for await (const line of splitLines(decompressedStream)) {
        if (line.trim() !== '') {
          yield JSON.parse(line);
        }
      }
    },
  };
}
