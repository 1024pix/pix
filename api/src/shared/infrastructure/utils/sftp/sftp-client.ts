import SftpClient from 'ssh2-sftp-client';

type SftpConnection = {
  host?: string;
  port?: number;
  username?: string;
  privateKey?: string;
};

type UploadFileParams = {
  connection: SftpConnection;
  content: string;
  remotePath: string;
};

export async function uploadFile({ connection, content, remotePath }: UploadFileParams): Promise<void> {
  const client = new SftpClient();
  await client.connect(connection);
  try {
    await client.put(Buffer.from(content), remotePath);
  } finally {
    await client.end();
  }
}

export const sftpClient = { uploadFile };
