import { Readable } from 'node:stream';

import { config } from '../../../../../config/config.js';
import { S3ObjectStorageProvider } from '../../../../shared/storage/infrastructure/providers/S3ObjectStorageProvider.js';

export function createCpfReceiptsStorage({
  client = S3ObjectStorageProvider.createClient(config.cpfReceipts.storage.client),
}: { client?: Pick<S3ObjectStorageProvider, 'startUpload'> } = {}) {
  return {
    async save({ filename, content }: { filename: string; content: Buffer }): Promise<void> {
      await client.startUpload({ filename, readableStream: Readable.from(content) });
    },
  };
}
