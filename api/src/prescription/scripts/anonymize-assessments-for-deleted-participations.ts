import { setTimeout } from 'node:timers/promises';

import { type Knex } from 'knex';

import { knex as defaultKnex } from '../../../db/knex-database-connection.js';
import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { DomainTransaction } from '../../shared/domain/DomainTransaction.js';
import type { logger as defaultLogger } from '../../shared/infrastructure/utils/logger.js';

const knex = defaultKnex as Knex;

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

export class AnonymizeAssessmentsForDeletedParticipations extends Script {
  constructor() {
    super({
      description: 'Script that removes campaignParticipationId in assessments for deleted participations',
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
          describe: 'Number of deleted participations handled by chunk',
          default: 2000,
        },
        startId: {
          type: 'number',
          describe: 'Resume the script from participations with an id greater or equal to this one',
          default: 1,
        },
      },
    });
  }

  async handle({ logger, options, dependencies = { sleep: setTimeout } }: ScriptParams): Promise<void> {
    const { dryRun, chunkSize, throttleDelay, startId } = options;

    logger.info(`Script execution started with options ${JSON.stringify(options)}`);

    let currentStartId = startId;
    let total = 0;

    while (true) {
      const participationIds = await knex<{ id: number; deletedAt: Date | null }>('campaign-participations')
        .whereNotNull('deletedAt')
        .where('id', '>=', currentStartId)
        .orderBy('id')
        .limit(chunkSize)
        .pluck('id');

      if (participationIds.length === 0) break;

      const lastId = participationIds[participationIds.length - 1];

      let count = 0;

      await DomainTransaction.execute(async () => {
        const knexConn = DomainTransaction.getConnection() as Knex.Transaction;

        count = await knexConn('assessments')
          .whereIn('campaignParticipationId', participationIds)
          .update({ campaignParticipationId: null, updatedAt: knex.fn.now() });

        if (dryRun) {
          await knexConn.rollback();
        }
      });

      total += count;
      currentStartId = lastId + 1;
      logger.info(
        `${dryRun ? '[DRY RUN] ' : ''}${count} assessments ${dryRun ? 'to anonymize' : 'anonymized'} (total: ${total}, lastParticipationId: ${lastId})`,
      );

      await dependencies.sleep(throttleDelay);
    }

    logger.info(`Script execution finished: ${total} assessments ${dryRun ? 'to anonymize' : 'anonymized'}`);
  }
}

await ScriptRunner.execute(import.meta.url, AnonymizeAssessmentsForDeletedParticipations);
