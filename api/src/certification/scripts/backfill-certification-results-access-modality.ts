import { setTimeout } from 'node:timers/promises';

import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { CERTIFICATION_CENTER_TYPES } from '../../shared/constants.js';
import { DomainTransaction } from '../../shared/domain/DomainTransaction.js';
import type { logger as defaultLogger } from '../../shared/infrastructure/utils/logger.js';
import { ACCESS_MODALITIES } from '../results/domain/constants.ts';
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
  certificationCenterType: string | null;
};

export class BackfillCertificationResultsAccessModality extends Script {
  constructor() {
    super({
      description:
        'Backfill the access modality of the certification results, from the type of the certification center',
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
      const certificationResultsToBackfill = await findCertificationResultsToBackfill({
        startId: currentStartId,
        endId: currentEndId,
      });
      if (certificationResultsToBackfill.length > 0) {
        try {
          await executeInTransaction({ dryRun }, () => backfill(certificationResultsToBackfill));
        } catch (error) {
          logger.error(`An error happened in batch ${currentStartId} - ${currentEndId} : ${String(error)}`);
          logger.info(
            `Script interrupted. Number of certification results processed so far : ${cntTotalCertificationResultsHandled}`,
          );
          logger.info(`To resume, run the script again with --startId=${currentStartId}`);
          throw error;
        }
      }
      logger.info(`Batch from ${currentStartId} to ${currentEndId} done`);
      cntTotalCertificationResultsHandled += certificationResultsToBackfill.length;
      currentStartId += chunkSize;
      await dependencies.sleep(throttleDelay);
    }
    logger.info(
      `Script finished. Number of certification results processed : ${cntTotalCertificationResultsHandled}, youpi`,
    );
  }
}

async function backfill(certificationResultsToBackfill: CertificationResultToBackfill[]): Promise<void> {
  const certificationResultsByAccessModality = Map.groupBy(
    certificationResultsToBackfill,
    ({ certificationCenterType }) =>
      certificationCenterType === CERTIFICATION_CENTER_TYPES.SCO
        ? ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE
        : ACCESS_MODALITIES.CANDIDAT_LIBRE,
  );
  const knexConn = DomainTransaction.getConnection();
  for (const [accessModality, certificationResults] of certificationResultsByAccessModality) {
    await knexConn('certification_results')
      .whereIn(
        'id',
        certificationResults.map(({ certificationResultId }) => certificationResultId),
      )
      .whereNull('accessModality')
      .update({ accessModality, updatedAt: knexConn.fn.now() });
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
      certificationCenterType: 'certification-centers.type',
    })
    .join('certification_results', 'certification_results.id', 'user_certification_results.certificationResultId')
    .leftJoin('sessions', 'sessions.id', 'user_certification_results.sessionId')
    .leftJoin('certification-centers', 'certification-centers.id', 'sessions.certificationCenterId')
    .where('user_certification_results.certificationCourseId', '>=', startId)
    .where('user_certification_results.certificationCourseId', '<=', endId)
    .whereNull('certification_results.accessModality')
    .orderBy('user_certification_results.certificationCourseId', 'asc');
}

await ScriptRunner.execute(import.meta.url, BackfillCertificationResultsAccessModality);
