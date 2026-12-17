import joi from 'joi';

import * as defaultUserRepository from '../../identity-access-management/infrastructure/repositories/user.repository.js';
import { csvFileStreamer } from '../../shared/application/scripts/parsers.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { ScriptWithJob } from '../../shared/application/scripts/script-with-job.js';
import { usecases } from '../domain/usecases/index.js';

const CHUNK_SIZE = 1000;

const columnSchemas = [{ name: 'userId', schema: joi.number().required() }];

export class AnonymizeUsersInBatchScript extends ScriptWithJob {
  constructor() {
    super({
      description: 'Anonymizes the given user accounts.',
      permanent: true,
      options: {
        file: {
          type: 'string',
          describe: 'The file path',
          demandOption: true,
          coerce: csvFileStreamer(columnSchemas),
        },
        anonymizerId: {
          type: 'number',
          describe: 'The user id of the person doing the anonymization',
          demandOption: true,
        },
        force: {
          type: 'boolean',
          describe: 'If present, already anonymized users will be anonymized again',
          default: false,
        },
        chunkSize: {
          type: 'number',
          describe: 'Chunk size to process the file',
          default: CHUNK_SIZE,
        },
        dryRun: {
          type: 'boolean',
          describe: 'If present, the script will not make any changes to the database',
          default: false,
        },
      },
    });

    this.succeededLines = 0;
    this.failedLines = 0;
    this.currentLineNumber = 0;
    this.currentChunkNumber = 0;
    this.errorOccured = false;
  }

  async handle({
    options,
    logger,
    anonymizeUsers = usecases.anonymizeUsers,
    userRepository = defaultUserRepository,
    jobClient,
  }) {
    const { file: streamFile, anonymizerId, force, chunkSize, dryRun } = options;

    await userRepository.get(anonymizerId);

    await super.handle({ jobClient });

    await streamFile(async (chunk) => {
      this.currentChunkNumber++;
      logger.info(`Processing chunk ${this.currentChunkNumber} (${chunk.length} rows)...`);

      this.currentLineNumber += chunk.length;
      if (dryRun) return;

      const userIds = chunk.map(({ userId }) => userId);

      try {
        const anonymizedCount = await anonymizeUsers({ userIds, updatedByUserId: anonymizerId, force });
        this.succeededLines += anonymizedCount;
      } catch (err) {
        this.errorOccured = true;
        this.failedLines += chunk.length;
        logger.error({ err }, `Error in chunk ${this.currentChunkNumber}`);
      }
    }, chunkSize);

    if (dryRun) {
      logger.info(`DryRun mode, ${this.currentLineNumber} user accounts to be processed.`);
      return;
    }

    logger.info(`${this.succeededLines} user accounts processed successfully.`);

    if (this.errorOccured) {
      throw new Error('There was some errors during the process.');
    }
  }
}

await ScriptRunner.execute(import.meta.url, AnonymizeUsersInBatchScript);
