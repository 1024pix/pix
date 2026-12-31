/** The parquet files of the capacities of the scorings, on the bucket of the data lake. */
import { Readable } from 'node:stream';

import { parquetWriteBuffer } from 'hyparquet-writer';

import { config } from '../../../../../config/config.js';
import { toDay } from '../../../../shared/infrastructure/utils/date-utils.ts';
import { S3ObjectStorageProvider } from '../../../../shared/storage/infrastructure/providers/S3ObjectStorageProvider.js';
import type { ExportCertificationChallengeCapacitiesJob } from '../../domain/models/ExportCertificationChallengeCapacitiesJob.ts';

export const FILE_PREFIX = 'certification-challenge-capacities/';

/** The timezone of the days partitioning the data lake. */
const DATA_LAKE_TIMEZONE = 'Europe/Paris';

const storage: { client?: ReturnType<typeof S3ObjectStorageProvider.createClient> } = {};

/** The client of the bucket, created on the first upload and shared by the next ones. */
function getClient() {
  return (storage.client ??= S3ObjectStorageProvider.createClient(
    config.certificationChallengeCapacitiesExport.storage.client,
  ));
}

/**
 * The name of the file of a scoring, in the Spark/Hive partition of its day, in
 * Paris time. The name depends only on the scoring: a job retried after a
 * failure rewrites its file instead of adding one, and a rescoring, scored at
 * another time, gets its own file.
 */
export function fileName({
  certificationCourseId,
  scoredAt,
}: Pick<ExportCertificationChallengeCapacitiesJob, 'certificationCourseId' | 'scoredAt'>): string {
  const [year, month, day] = toDay(scoredAt, DATA_LAKE_TIMEZONE).split('-');

  return `${FILE_PREFIX}scored_year=${year}/scored_month=${month}/scored_day=${day}/${certificationCourseId}_${scoredAt.getTime()}.parquet`;
}

function toParquet({ certificationCourseId, scoredAt, capacities }: ExportCertificationChallengeCapacitiesJob) {
  return parquetWriteBuffer({
    columnData: [
      { name: 'certificationCourseId', type: 'INT32', data: capacities.map(() => certificationCourseId) },
      {
        name: 'certificationChallengeId',
        type: 'INT32',
        data: capacities.map(({ certificationChallengeId }) => certificationChallengeId),
      },
      {
        name: 'answerId',
        type: 'INT64',
        nullable: true,
        data: capacities.map(({ answerId }) => (answerId === null ? null : BigInt(answerId))),
      },
      { name: 'capacity', type: 'DOUBLE', data: capacities.map(({ capacity }) => capacity) },
      { name: 'scoredAt', type: 'TIMESTAMP', data: capacities.map(() => scoredAt) },
    ],
  });
}

/** Uploads the capacities of a scoring as its parquet file, replacing a file of that name. */
export async function save(scoring: ExportCertificationChallengeCapacitiesJob): Promise<void> {
  await getClient().startUpload({
    filename: fileName(scoring),
    readableStream: Readable.from(Buffer.from(toParquet(scoring))),
  });
}
