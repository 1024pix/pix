import { setTimeout } from 'node:timers/promises';

import { type Knex } from 'knex';

import { knex as defaultKnex } from '../../../db/knex-database-connection.js';
import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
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
          describe: 'Resume the script from participations with an id strictly greater than this one',
          default: 0,
        },
      },
    });
  }

  async handle({ logger, options, dependencies = { sleep: setTimeout } }: ScriptParams): Promise<void> {
    const { dryRun, chunkSize, throttleDelay, startId } = options;

    logger.info(`Script execution started with options ${JSON.stringify(options)}`);

    let lastId = startId;
    let total = 0;

    while (true) {
      const participationIds = await knex<{ id: number; deletedAt: Date | null }>('campaign-participations')
        .whereNotNull('deletedAt')
        .where('id', '>', lastId)
        .orderBy('id')
        .limit(chunkSize)
        .pluck('id');

      if (participationIds.length === 0) break;

      lastId = participationIds[participationIds.length - 1];

      const assessmentsQuery = knex('assessments').whereIn('campaignParticipationId', participationIds);

      let count: number;
      if (dryRun) {
        const result = await assessmentsQuery.count({ count: '*' }).first();
        count = Number(result?.count ?? 0);
      } else {
        count = await assessmentsQuery.update({ campaignParticipationId: null, updatedAt: knex.fn.now() });
      }

      total += count;
      logger.info(
        `${dryRun ? '[DRY RUN] ' : ''}${count} assessments ${dryRun ? 'to anonymize' : 'anonymized'} (total: ${total}, lastParticipationId: ${lastId})`,
      );

      if (!dryRun && count > 0) {
        await dependencies.sleep(throttleDelay);
      }
    }

    logger.info(`Script execution finished: ${total} assessments ${dryRun ? 'to anonymize' : 'anonymized'}`);
  }
}

await ScriptRunner.execute(import.meta.url, AnonymizeAssessmentsForDeletedParticipations);
