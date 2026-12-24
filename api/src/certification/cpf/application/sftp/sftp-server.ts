import { timingSafeEqual } from 'node:crypto';

import ssh2, { type AuthContext, type ParsedKey, type Server } from 'ssh2';

import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { handleSftpSession, type StoreFile } from './sftp-session.ts';

const MAX_CONNECTIONS = 20;
const AUTHENTICATION_TIMEOUT_MS = 20_000;

type ServerOptions = {
  hostPrivateKey: string;
  username: string;
  authorizedKeys: string[];
  maxFileSize: number;
  storeFile: StoreFile;
};

export function createSftpServer(options: ServerOptions): Server {
  const { hostPrivateKey, username, storeFile, maxFileSize } = options;
  const authorizedKeys = options.authorizedKeys.map(parsePublicKey);

  const server = new ssh2.Server({ hostKeys: [hostPrivateKey] }, (client, { ip }) => {
    const authenticationTimeout = setTimeout(() => client.end(), AUTHENTICATION_TIMEOUT_MS);

    client.on('authentication', (context) => {
      if (isAuthorized(context, { username, authorizedKeys })) return context.accept();
      context.reject(['publickey']);
    });

    client.on('ready', () => {
      clearTimeout(authenticationTimeout);
      logger.info({ event: 'cpf-receipts-client-authenticated', ip }, 'Client authenticated');
    });

    // Only SFTP is offered: ssh2 refuses shells, commands and port forwarding, which have no listener
    client.on('session', (acceptSession) => {
      acceptSession().on('sftp', (acceptSftp) => {
        handleSftpSession(acceptSftp(), { storeFile, maxFileSize, ip });
      });
    });

    // Without this listener, any network error or port scan would crash the process
    client.on('error', (error) => logger.warn({ event: 'cpf-receipts-client-error', ip, err: error }, 'Client error'));
    client.on('close', () => clearTimeout(authenticationTimeout));
  });
  server.maxConnections = MAX_CONNECTIONS;

  return server;
}

function isAuthorized(
  context: AuthContext,
  { username, authorizedKeys }: { username: string; authorizedKeys: ParsedKey[] },
): boolean {
  if (context.method !== 'publickey' || context.username !== username) return false;

  const authorizedKey = authorizedKeys.find((key) => isSameKey(key.getPublicSSH(), context.key.data));
  if (!authorizedKey) return false;

  // Clients first ask, without signature, whether the key would be accepted
  if (!context.signature || !context.blob) return true;
  return authorizedKey.verify(context.blob, context.signature, context.hashAlgo) === true;
}

function isSameKey(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

function parsePublicKey(publicKey: string): ParsedKey {
  const parsedKey = ssh2.utils.parseKey(publicKey);
  if (parsedKey instanceof Error) throw new Error('Invalid authorized key', { cause: parsedKey });
  return parsedKey;
}
