import { knex as datamartKnex } from '../../../datamart/knex-database-connection.js';
import { Script } from '../../shared/application/scripts/script.js';
import { ScriptRunner } from '../../shared/application/scripts/script-runner.js';
import { DomainTransaction } from '../../shared/domain/DomainTransaction.js';
import { executeInTransaction } from './tooling/transaction.ts';

const CERTIFICATION_VERSIONS_TABLE = 'certification_versions';
const CERTIFICATION_FRAMEWORKS_CHALLENGES_TABLE = 'certification-frameworks-challenges';
const CALIBRATION_VERSIONS_TABLE = 'calibration_versions';
const CALIBRATION_CHALLENGES_TABLE = 'calibration_challenges';

export class BackfillCalibrationVersionsAndChallenges extends Script {
  constructor() {
    super({
      description:
        'Backfill calibration_versions and calibration_challenges from existing certification_versions and certification-frameworks-challenges',
      permanent: false,
      options: {
        dryRun: {
          type: 'boolean',
          describe: 'Run the script without making any database changes',
          default: true,
        },
      },
    });
  }

  async handle({ logger, options }) {
    const { dryRun } = options;
    const knexConn = DomainTransaction.getConnection();

    const versions = await knexConn(CERTIFICATION_VERSIONS_TABLE)
      .select('id', 'scope', 'externalCalibrationId', 'globalScoringConfiguration', 'competencesScoringConfiguration')
      .whereNull('calibrationVersionId');

    logger.info(`Found ${versions.length} certification_versions to process`);

    let processedCount = 0;
    let skippedCount = 0;
    let totalChallengesCount = 0;

    for (const version of versions) {
      const challenges = await knexConn(CERTIFICATION_FRAMEWORKS_CHALLENGES_TABLE)
        .select('challengeId', 'discriminant', 'difficulty')
        .where('versionId', version.id)
        .whereNotNull('discriminant')
        .whereNotNull('difficulty');

      if (challenges.length === 0) {
        logger.info(`  Skipping version ${version.id} (${version.scope}) — no challenges`);
        skippedCount++;
        continue;
      }

      let calibratedAt = null;
      if (version.externalCalibrationId) {
        const calibrationInfo = await datamartKnex
          .select({ calibratedAt: 'calibration_date' })
          .from('data_calibrations')
          .where({ id: version.externalCalibrationId })
          .first();
        calibratedAt = calibrationInfo?.calibratedAt ?? null;
      }

      logger.info(
        `  Processing version ${version.id} (${version.scope}) — ${challenges.length} challenges, calibratedAt=${calibratedAt ?? 'null'}`,
      );

      await executeInTransaction({ dryRun }, async () => {
        const [calibrationVersion] = await knexConn(CALIBRATION_VERSIONS_TABLE)
          .insert({
            scope: version.scope,
            externalCalibrationId: version.externalCalibrationId,
            globalMeshes: version.globalScoringConfiguration
              ? JSON.stringify(version.globalScoringConfiguration)
              : null,
            competencesMeshes: version.competencesScoringConfiguration
              ? JSON.stringify(version.competencesScoringConfiguration)
              : null,
            calibratedAt,
          })
          .returning('id');

        await knexConn.batchInsert(
          CALIBRATION_CHALLENGES_TABLE,
          challenges.map((c) => ({
            calibrationVersionId: calibrationVersion.id,
            challengeId: c.challengeId,
            discriminant: c.discriminant,
            difficulty: c.difficulty,
          })),
        );

        await knexConn(CERTIFICATION_VERSIONS_TABLE)
          .where('id', version.id)
          .update({ calibrationVersionId: calibrationVersion.id });
      });

      processedCount++;
      totalChallengesCount += challenges.length;
    }

    logger.info(
      `Done. Processed: ${processedCount}, skipped (no challenges): ${skippedCount}, challenges: ${totalChallengesCount}${dryRun ? ' (DRY RUN — no changes made)' : ''}`,
    );
  }
}

await ScriptRunner.execute(import.meta.url, BackfillCalibrationVersionsAndChallenges);
