import path from 'node:path';

import ssh2, { type Attributes, type SFTPWrapper } from 'ssh2';

import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { ReceivedFile } from './received-file.ts';

const { OPEN_MODE, STATUS_CODE } = ssh2.utils.sftp;

const VALID_FILENAME = /^\w[\w.-]{0,199}$/;
const MAX_OPEN_HANDLES = 10;
const DIRECTORY_MODE = 0o040300;
const FILE_MODE = 0o100200;

export type StoreFile = (file: { filename: string; content: Buffer }) => Promise<void>;

/**
 * Write-only drop box: a single root directory, always listed as empty, in which files can only be created.
 * Requests without a listener (READ, RENAME, REMOVE, MKDIR…) are answered OP_UNSUPPORTED by ssh2.
 */
export function handleSftpSession(
  sftp: SFTPWrapper,
  { storeFile, maxFileSize, ip }: { storeFile: StoreFile; maxFileSize: number; ip: string },
): void {
  const openFiles = new Map<number, ReceivedFile>();
  const openDirectories = new Set<number>();
  // Some clients check the size of the file once it is uploaded
  const storedFileSizes = new Map<string, number>();
  let nextHandle = 0;

  // Some clients, such as OpenSSH, wait for the server to close the channel before disconnecting
  sftp.on('end', () => sftp.end());

  sftp.on('REALPATH', (requestId, givenPath) => {
    const filename = toAbsolutePath(givenPath);
    sftp.name(requestId, [{ filename, longname: filename, attrs: toAttributes(DIRECTORY_MODE, 0) }]);
  });

  sftp.on('STAT', sendAttributes);
  sftp.on('LSTAT', sendAttributes);

  // Clients set permissions and dates after an upload: they are meaningless here, but refusing would fail the upload
  sftp.on('SETSTAT', (requestId) => sftp.status(requestId, STATUS_CODE.OK));
  sftp.on('FSETSTAT', (requestId) => sftp.status(requestId, STATUS_CODE.OK));

  sftp.on('OPENDIR', (requestId, givenPath) => {
    if (toAbsolutePath(givenPath) !== '/') return sftp.status(requestId, STATUS_CODE.NO_SUCH_FILE);
    if (hasTooManyHandles()) return sftp.status(requestId, STATUS_CODE.FAILURE);
    const handle = nextHandle++;
    openDirectories.add(handle);
    sftp.handle(requestId, serializeHandle(handle));
  });

  sftp.on('READDIR', (requestId, handle) => {
    const isOpen = openDirectories.has(parseHandle(handle));
    sftp.status(requestId, isOpen ? STATUS_CODE.EOF : STATUS_CODE.FAILURE);
  });

  sftp.on('OPEN', (requestId, givenPath, flags) => {
    const filename = toAbsolutePath(givenPath).slice(1);
    const isWriting = (flags & OPEN_MODE.WRITE) !== 0 && (flags & OPEN_MODE.APPEND) === 0;
    if (!isWriting || !VALID_FILENAME.test(filename)) {
      logger.warn({ event: 'cpf-receipts-file-refused', ip, path: givenPath, flags }, 'File refused');
      return sftp.status(requestId, STATUS_CODE.PERMISSION_DENIED);
    }
    if (hasTooManyHandles()) return sftp.status(requestId, STATUS_CODE.FAILURE);
    const handle = nextHandle++;
    openFiles.set(handle, new ReceivedFile({ filename, maxSize: maxFileSize }));
    sftp.handle(requestId, serializeHandle(handle));
  });

  sftp.on('WRITE', (requestId, handle, offset, data) => {
    const file = openFiles.get(parseHandle(handle));
    if (!file) return sftp.status(requestId, STATUS_CODE.FAILURE);
    try {
      file.write(offset, data);
      sftp.status(requestId, STATUS_CODE.OK);
    } catch (error) {
      logger.error({ event: 'cpf-receipts-file-failed', ip, filename: file.filename, err: error }, 'Chunk refused');
      sftp.status(requestId, STATUS_CODE.FAILURE);
    }
  });

  // The file is stored on CLOSE only: an interrupted upload leaves nothing behind,
  // and the client gets a success only once the file is safely stored.
  sftp.on('CLOSE', (requestId, handle) => void closeHandle(requestId, handle));

  async function closeHandle(requestId: number, serializedHandle: Buffer) {
    const handle = parseHandle(serializedHandle);
    if (openDirectories.delete(handle)) return sftp.status(requestId, STATUS_CODE.OK);

    const file = openFiles.get(handle);
    if (!file) return sftp.status(requestId, STATUS_CODE.FAILURE);
    openFiles.delete(handle);

    const { filename } = file;
    try {
      const content = file.toBuffer();
      await storeFile({ filename, content });
      storedFileSizes.set(filename, content.length);
      logger.info({ event: 'cpf-receipts-file-stored', ip, filename, size: content.length }, 'File stored');
      sftp.status(requestId, STATUS_CODE.OK);
    } catch (error) {
      logger.error({ event: 'cpf-receipts-file-failed', ip, filename, err: error }, 'File could not be stored');
      sftp.status(requestId, STATUS_CODE.FAILURE);
    }
  }

  function sendAttributes(requestId: number, givenPath: string) {
    const absolutePath = toAbsolutePath(givenPath);
    if (absolutePath === '/') return sftp.attrs(requestId, toAttributes(DIRECTORY_MODE, 0));
    const size = storedFileSizes.get(absolutePath.slice(1));
    if (size === undefined) return sftp.status(requestId, STATUS_CODE.NO_SUCH_FILE);
    sftp.attrs(requestId, toAttributes(FILE_MODE, size));
  }

  function hasTooManyHandles() {
    return openFiles.size + openDirectories.size >= MAX_OPEN_HANDLES;
  }
}

function toAbsolutePath(givenPath: string): string {
  return path.posix.resolve('/', givenPath);
}

function toAttributes(mode: number, size: number): Attributes {
  return { mode, size, uid: 0, gid: 0, atime: 0, mtime: 0 };
}

function serializeHandle(handle: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(handle);
  return buffer;
}

function parseHandle(buffer: Buffer): number {
  return buffer.length === 4 ? buffer.readUInt32BE() : -1;
}
