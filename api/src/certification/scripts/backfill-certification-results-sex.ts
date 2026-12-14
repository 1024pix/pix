import { setTimeout } from 'node:timers/promises';

import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { DomainTransaction } from '../../shared/domain/DomainTransaction.js';
import type { logger as defaultLogger } from '../../shared/infrastructure/utils/logger.js';
import { executeInTransaction } from './tooling/transaction.ts';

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

type CertificationResultToBackfill = {
  certificationResultId: string;
  sex: string;
};

const SEXES = ['M', 'F'];

export class BackfillCertificationResultsSex extends Script {
  constructor() {
    super({
      description: 'Backfill the sex of the certification results, from the certification course',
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
          describe: 'Number of certification-course ids handled by chunk',
          default: 2000,
        },
        startId: {
          type: 'number',
          describe: 'ID of the certification-course from which we start processing',
          default: 1,
        },
        endId: {
          type: 'number',
          describe: 'ID of the certification-course on which we stop processing (included). Defaults to the max id',
        },
      },
    });
  }

  async handle({ logger, options, dependencies = { sleep: setTimeout } }: ScriptParams): Promise<void> {
    const { dryRun, chunkSize, throttleDelay, startId } = options;
    logger.info(`Script execution started with options ${JSON.stringify(options)}`);
    let cntTotalCertificationResultsHandled = 0;
    let currentStartId = startId;
    const endId = options.endId ?? (await findMaxCertificationCourseId());
    while (currentStartId <= endId) {
      const currentEndId = Math.min(currentStartId + chunkSize - 1, endId);
      let cntCertificationResultsHandled = 0;
      try {
        await executeInTransaction({ dryRun }, async () => {
          const certificationResultsToBackfill = await findCertificationResultsToBackfill({
            startId: currentStartId,
            endId: currentEndId,
          });
          await backfill(certificationResultsToBackfill);
          cntCertificationResultsHandled = certificationResultsToBackfill.length;
        });
      } catch (error) {
        logger.error(`An error happened in batch ${currentStartId} - ${currentEndId} : ${String(error)}`);
        logger.info(
          `Script interrupted. Number of certification results processed so far : ${cntTotalCertificationResultsHandled}`,
        );
        logger.info(`To resume, run the script again with --startId=${currentStartId}`);
        throw error;
      }
      logger.info(`Batch from ${currentStartId} to ${currentEndId} done`);
      cntTotalCertificationResultsHandled += cntCertificationResultsHandled;
      currentStartId += chunkSize;
      await dependencies.sleep(throttleDelay);
    }
    logger.info(
      `Script finished. Number of certification results processed : ${cntTotalCertificationResultsHandled}, youpi`,
    );
  }
}

async function backfill(certificationResultsToBackfill: CertificationResultToBackfill[]): Promise<void> {
  const certificationResultsBySex = Map.groupBy(certificationResultsToBackfill, ({ sex }) => sex);
  const knexConn = DomainTransaction.getConnection();
  for (const [sex, certificationResults] of certificationResultsBySex) {
    await knexConn('certification_results')
      .whereIn(
        'id',
        certificationResults.map(({ certificationResultId }) => certificationResultId),
      )
      .whereNull('sex')
      .update({ sex, updatedAt: knexConn.fn.now() });
  }
}

async function findMaxCertificationCourseId(): Promise<number> {
  const [{ max }] =
    await DomainTransaction.getConnection()('user_certification_results').max<{ max: number | null }[]>(
      'certificationCourseId as max',
    );
  return max ?? 0;
}

async function findCertificationResultsToBackfill({
  startId,
  endId,
}: {
  startId: number;
  endId: number;
}): Promise<CertificationResultToBackfill[]> {
  return DomainTransaction.getConnection()('user_certification_results')
    .select({
      certificationResultId: 'user_certification_results.certificationResultId',
      sex: 'certification-courses.sex',
    })
    .join('certification_results', 'certification_results.id', 'user_certification_results.certificationResultId')
    .join('certification-courses', 'certification-courses.id', 'user_certification_results.certificationCourseId')
    .where('user_certification_results.certificationCourseId', '>=', startId)
    .where('user_certification_results.certificationCourseId', '<=', endId)
    .whereNull('certification_results.sex')
    .whereIn('certification-courses.sex', SEXES)
    .orderBy('user_certification_results.certificationCourseId', 'asc');
}

await ScriptRunner.execute(import.meta.url, BackfillCertificationResultsSex);
