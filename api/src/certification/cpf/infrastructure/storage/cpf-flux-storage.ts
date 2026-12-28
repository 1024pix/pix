import path from 'node:path';

import { config } from '../../../../../config/config.js';
import { sftpClient } from '../../../../shared/infrastructure/utils/sftp/sftp-client.ts';

/** The file name only depends on the parameters: a job run again overwrites the file it has already uploaded */
export async function uploadFlux({
  idFlux,
  date,
  content,
}: {
  idFlux: string;
  date: Date;
  content: string;
}): Promise<string> {
  const { remoteDirectory, ...connection } = config.cpf.sftp;
  const remotePath = path.posix.join(remoteDirectory, `EXTPC5GIPPICS_${idFlux}_${toCompactUtcTimestamp(date)}.xml`);
  await sftpClient.uploadFile({ connection, content, remotePath });
  return remotePath;
}

// 2026-11-15T09:00:00.000Z → 20261115090000
function toCompactUtcTimestamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace(/\D/g, '');
}
