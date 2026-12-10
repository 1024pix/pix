import { buildChallengesConfiguration, withChallengesConfiguration } from './configuration.js';
import { toPassationRecord } from './passation-record.js';
import { simulatePassation } from './simulate-passation.js';
import { findTargetProfileSkillIds } from './target-profile.js';

/**
 * Passation records of one batch: each passation of the batch is simulated, then put in the recorded format.
 * @param {object} params
 * @param {{ id: number, challengesConfiguration: object }} params.cellVersion - version carrying the cell configuration
 * @param {object[]} params.challenges - calibrated challenges, loaded once
 * @param {{ cell: object, from: number, to: number }} params.batch
 * @param {string} params.locale
 * @param {boolean} [params.accessibilityAdjustmentNeeded]
 * @param {string[]|null} [params.skillIds] - skills of the cell target profile (family 2)
 * @param {string} params.simulationId
 * @param {string} params.planName
 * @returns {AsyncGenerator<object>}
 */
export async function* generateBatchRecords({
  cellVersion,
  challenges,
  batch,
  locale,
  accessibilityAdjustmentNeeded = false,
  skillIds = null,
  simulationId,
  planName,
}) {
  for (let passationIndex = batch.from; passationIndex < batch.to; passationIndex++) {
    const { seed, simulationReport } = await simulatePassation({
      cellVersion,
      challenges,
      cell: batch.cell,
      passationIndex,
      locale,
      accessibilityAdjustmentNeeded,
      skillIds,
    });
    yield toPassationRecord({
      simulationId,
      planName,
      versionId: cellVersion.id,
      cell: batch.cell,
      passationIndex,
      seed,
      simulationReport,
    });
  }
}

/**
 * Generator of records for `runBatches`: builds the configuration of the batch cell
 * (version < plan overrides < cell), then simulates its passations.
 * @param {object} params
 * @param {{ id: number, challengesConfiguration: object }} params.loadedVersion - version loaded once from the database
 * @param {object} params.planOverrides - `challengesConfiguration` of the simulation plan
 * @param {object[]} params.challenges
 * @param {string} params.locale
 * @param {boolean} [params.accessibilityAdjustmentNeeded]
 * @param {{ id: string, skillIds: string[] }[]} [params.targetProfiles] - target profiles of the plan (family 2)
 * @param {string} params.simulationId
 * @param {string} params.planName
 * @returns {(batch: object) => AsyncGenerator<object>}
 */
export function createBatchRecordsGenerator({
  loadedVersion,
  planOverrides,
  challenges,
  locale,
  accessibilityAdjustmentNeeded = false,
  targetProfiles = [],
  simulationId,
  planName,
}) {
  return function generateRecordsOfBatch(batch) {
    const cellConfiguration = buildChallengesConfiguration({
      versionConfiguration: loadedVersion.challengesConfiguration,
      planOverrides,
      cell: batch.cell,
    });
    return generateBatchRecords({
      cellVersion: withChallengesConfiguration(loadedVersion, cellConfiguration),
      challenges,
      batch,
      locale,
      accessibilityAdjustmentNeeded,
      skillIds: findTargetProfileSkillIds({ targetProfiles, cell: batch.cell }),
      simulationId,
      planName,
    });
  };
}
