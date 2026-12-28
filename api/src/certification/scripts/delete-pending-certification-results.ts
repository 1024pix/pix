import { setTimeout } from 'node:timers/promises';

import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { DomainTransaction } from '../../shared/domain/DomainTransaction.js';
import type { logger as defaultLogger } from '../../shared/infrastructure/utils/logger.js';
import { PENDING_CERTIFICATION_RESULT_STATUS } from '../results/domain/constants.ts';
import { executeInTransaction } from './tooling/transaction.ts';

/**
 * Deletes the `pending` rows of certification_results, with their links and competence results:
 * a certification result is now created at publication only.
 * certification_results has a uuid key: chunks are scanned on user_certification_results.certificationCourseId.
 */

type Options = {
  dryRun: boolean;
  throttleDelay: number;
  chunkSize: number;
  startId: number;
  endId?: number;
};

type ScriptParams = {
  command: string;
  logger: typeof defaultLogger;
  options: Options;
  dependencies?: { sleep: (delay: number) => Promise<unknown> };
};

export class DeletePendingCertificationResults extends Script {
  constructor() {
    super({
      description: 'Delete pending certification results, now created at publication only',
      permanent: false,
      options: {
        dryRun: {
          type: 'boolean',
          describe: 'Run the script without making any database changes',
          default: true,
        },
        throttleDelay: {
          type: 'number',
          describe: 'The throttle delay',
          default: 200,
        },
        chunkSize: {
          type: 'number',
          describe: 'Number of certification course ids handled by chunk',
          default: 2000,
        },
        startId: {
          type: 'number',
          describe: 'Certification course id on which we start the process',
          default: 1,
        },
        endId: {
          type: 'number',
          describe: 'Certification course id on which we stop the process (included), max id by default',
        },
      },
    });
  }

  async handle({ logger, options, dependencies = { sleep: setTimeout } }: ScriptParams): Promise<void> {
    const { dryRun, chunkSize, throttleDelay, startId, endId } = options;
    logger.info(`Script execution started with options ${JSON.stringify(options)}`);
    let cntTotalItemsHandled = 0;
    let currentStartId = startId;
    // Computed once: rows created during the run are not processed
    const maxId = endId ?? (await findMaxCertificationCourseId());
    while (currentStartId <= maxId) {
      const chunkEndId = Math.min(currentStartId + chunkSize, maxId + 1);
      let deletedCount = 0;
      try {
        await executeInTransaction({ dryRun }, async () => {
          deletedCount = await deletePendingCertificationResults(currentStartId, chunkEndId);
        });
      } catch (error) {
        logger.error(`An error happened in batch ${currentStartId} - ${chunkEndId - 1} : ${String(error)}`);
        logger.info(`Script interrupted. Number of items processed so far : ${cntTotalItemsHandled}`);
        logger.info(`To resume, run the script again with --startId=${currentStartId}`);
        throw error;
      }
      logger.info(`Batch from ${currentStartId} to ${chunkEndId - 1} done`);
      cntTotalItemsHandled += deletedCount;
      currentStartId += chunkSize;
      await dependencies.sleep(throttleDelay);
    }
    logger.info(`Script finished. Number of items processed : ${cntTotalItemsHandled}`);
  }
}

async function findMaxCertificationCourseId(): Promise<number> {
  const [{ max }] =
    await DomainTransaction.getConnection()('user_certification_results').max<{ max: number | null }[]>(
      'certificationCourseId as max',
    );
  return max ?? 0;
}

async function deletePendingCertificationResults(startId: number, endId: number): Promise<number> {
  const knexConn = DomainTransaction.getConnection();
  const certificationResultIds = await knexConn('user_certification_results')
    .join('certification_results', 'certification_results.id', 'user_certification_results.certificationResultId')
    .where('user_certification_results.certificationCourseId', '>=', startId)
    .where('user_certification_results.certificationCourseId', '<', endId)
    .where('certification_results.status', PENDING_CERTIFICATION_RESULT_STATUS)
    .pluck('certification_results.id');
  if (certificationResultIds.length === 0) return 0;

  await knexConn('certification_competence_results').whereIn('certificationResultId', certificationResultIds).delete();
  await knexConn('user_certification_results').whereIn('certificationResultId', certificationResultIds).delete();
  await knexConn('certification_results').whereIn('id', certificationResultIds).delete();
  return certificationResultIds.length;
}

await ScriptRunner.execute(import.meta.url, DeletePendingCertificationResults);
