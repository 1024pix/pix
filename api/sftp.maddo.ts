import { config, schema as configSchema } from './config/config.js';
import { createSftpServer } from './src/certification/cpf/application/sftp/sftp-server.ts';
import { createCpfReceiptsStorage } from './src/certification/cpf/infrastructure/storage/cpf-receipts-storage.ts';
import { registerProcessErrorHandlers } from './src/shared/infrastructure/process-error-handlers.js';
import { logger } from './src/shared/infrastructure/utils/logger.js';
import { validateEnvironmentVariables } from './src/shared/infrastructure/validate-environment-variables.js';

validateEnvironmentVariables(configSchema);

const { sftp, storage: storageConfig } = config.cpfReceipts;
// These values are optional in the schema: the other processes do not receive the CPF receipts
const missingValues = Object.entries({ ...sftp, ...storageConfig.client })
  .filter(([, value]) => value === undefined || (Array.isArray(value) && value.length === 0))
  .map(([name]) => name);
if (missingValues.length > 0) {
  throw new Error(`CPF receipts configuration is invalid, missing: ${missingValues.join(', ')}`);
}

const storage = createCpfReceiptsStorage();
const server = createSftpServer({
  hostPrivateKey: sftp.hostPrivateKey as string,
  username: sftp.username as string,
  authorizedKeys: sftp.authorizedKeys,
  maxFileSize: sftp.maxFileSize,
  storeFile: (file) => storage.save(file),
});

server.listen(config.port, '0.0.0.0', () => {
  logger.info(`SFTP server listening on port ${config.port}`);
  registerProcessErrorHandlers();
});

function stop(signal: string) {
  logger.info(`Received signal: ${signal}. Stopping SFTP server...`);
  // Refuses new connections, the process exits once the current ones are over
  server.close();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
