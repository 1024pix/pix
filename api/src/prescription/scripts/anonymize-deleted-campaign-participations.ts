import { setTimeout } from 'node:timers/promises';

import { type Knex } from 'knex';

import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { DomainTransaction } from '../../shared/domain/DomainTransaction.js';
import type { logger as defaultLogger } from '../../shared/infrastructure/utils/logger.js';

type Options = {
  dryRun: boolean;
  throttleDelay: number;
  chunkSize: number;
  startId: number;
};

type ScriptParams = {
  command: string;
  logger: typeof defaultLogger;
  options: Options;
  dependencies?: { sleep: (delay: number) => Promise<unknown> };
};

export class AnonymizeDeletedCampaignParticipations extends Script {
  constructor() {
    super({
      description: 'Script that sets userId to null for deleted campaign participations',
      permanent: false,
      options: {
        dryRun: {
          type: 'boolean',
          describe: 'Run the script without making any database changes',
          default: true,
        },
        throttleDelay: {
          type: 'number',
          describe: 'Delay in milliseconds between two chunks',
          default: 200,
        },
        chunkSize: {
          type: 'number',
          describe: 'Range of campaign participation ids handled by chunk',
          default: 2000,
        },
        startId: {
          type: 'number',
          describe: 'ID of the campaign participation on which we start the process',
          default: 1,
        },
      },
    });
  }

  async handle({ logger, options, dependencies = { sleep: setTimeout } }: ScriptParams): Promise<void> {
    const { dryRun, chunkSize, throttleDelay, startId } = options;
    logger.info(`Script execution started with options ${JSON.stringify(options)}`);

    let total = 0;
    let currentStartId = startId;
    // Computed once: participations created during the run are not processed
    const maxId = await findMaxId();

    while (currentStartId <= maxId) {
      const endId = currentStartId + chunkSize - 1;
      let count = 0;
      try {
        await DomainTransaction.execute(async () => {
          count = await anonymizeDeletedParticipations(currentStartId, chunkSize);
          if (dryRun) {
            const knexConn = DomainTransaction.getConnection() as Knex.Transaction;
            await knexConn.rollback();
          }
        });
      } catch (error) {
        logger.error(`An error happened in batch ${currentStartId} - ${endId} : ${String(error)}`);
        logger.info(`Script interrupted. Number of participations processed so far : ${total}`);
        logger.info(`To resume, run the script again with --startId=${currentStartId}`);
        throw error;
      }

      total += count;
      logger.info(
        `${dryRun ? '[DRY RUN] ' : ''}Batch from ${currentStartId} to ${endId} done: ${count} participations ${dryRun ? 'to anonymize' : 'anonymized'} (total: ${total})`,
      );
      currentStartId += chunkSize;
      await dependencies.sleep(throttleDelay);
    }

    logger.info(`Script execution finished: ${total} participations ${dryRun ? 'to anonymize' : 'anonymized'}`);
  }
}

async function findMaxId(): Promise<number> {
  const [{ max }] =
    await DomainTransaction.getConnection()('campaign-participations').max<{ max: number | null }[]>('id as max');
  return max ?? 0;
}

async function anonymizeDeletedParticipations(startId: number, chunkSize: number): Promise<number> {
  return DomainTransaction.getConnection()('campaign-participations')
    .where('id', '>=', startId)
    .where('id', '<', startId + chunkSize)
    .whereNotNull('deletedAt')
    .whereNotNull('userId')
    .update({ userId: null });
}

await ScriptRunner.execute(import.meta.url, AnonymizeDeletedCampaignParticipations);
