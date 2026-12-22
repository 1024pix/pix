import SftpClient from 'ssh2-sftp-client';

export type SftpConnection = Pick<Parameters<SftpClient['connect']>[0], 'host' | 'port' | 'username' | 'privateKey'>;

type Client = Pick<SftpClient, 'connect' | 'put' | 'end'>;

export async function uploadFile(
  { connection, content, remotePath }: { connection: SftpConnection; content: string; remotePath: string },
  { createClient = (): Client => new SftpClient() }: { createClient?: () => Client } = {},
): Promise<void> {
  const client = createClient();
  await client.connect(connection);
  try {
    await client.put(Buffer.from(content), remotePath);
  } finally {
    await client.end();
  }
}

export const sftpClient = { uploadFile };
