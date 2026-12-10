import { DEFAULT_ROUNDS } from '../shared/campaigns.js';
import { buildRunKeys } from '../simulate-capacity-estimation/passation-files.js';
import { assertConsistentRuns, assertNoDuplicatePassations } from './analysis-inputs.js';
import { readRunPassations } from './analysis-run.js';
import { buildFamily2StageOutputs } from './family-2-outputs.js';
import { buildRunConfiguration, toPassationFeatures } from './features.js';
import { toImposedPositionFeatures } from './imposed-positions.js';
import { summarizeImposedPositionsCell } from './imposed-positions-statistics.js';
import { toReferenceCellKey } from './pairing.js';
import { summarizePreliminaryChecks } from './preliminary-checks.js';
import {
  collectReferenceFeatures,
  findMissingReferenceCellKeys,
  findReferenceValidityRange,
  readReferenceRuns,
} from './reference-passations.js';
import { buildSimulationConfiguration } from './simulation-configuration.js';
import { FAMILY_2_THRESHOLDS } from './thresholds.js';

const PROGRESS_EVERY_PASSATIONS = 10_000;

/**
 * The reference runs must be completed, simulated on the same version as family 2: otherwise pairing means nothing.
 * @param {{ versionId: number }} runs - family 2 runs, see `assertConsistentRuns`
 * @param {object[]} referenceManifests
 */
export function assertReferenceOnSameVersion(runs, referenceManifests) {
  const referenceRuns = assertConsistentRuns(referenceManifests);
  if (referenceRuns.versionId !== runs.versionId) {
    throw new Error(
      `Reference runs simulated on version ${referenceRuns.versionId}, family 2 on version ${runs.versionId}`,
    );
  }
}

async function summarizeFamily2Passations({
  storage,
  simulationIds,
  simulationManifests,
  runConfiguration,
  plan,
  bankEntries,
  logger,
}) {
  const profileSkillIdsById = new Map(plan.targetProfiles.map(({ id, skillIds }) => [id, new Set(skillIds)]));
  const imposedPositionContext = {
    positions: runConfiguration.questionNumberToPickFromSkillList ?? [],
    bankEntries,
    competenceGap: runConfiguration.challengesBetweenSameCompetence,
  };
  const passationFeatures = [];
  for await (const passationRecord of readRunPassations({ storage, simulationIds, manifests: simulationManifests })) {
    passationFeatures.push({
      ...toPassationFeatures(passationRecord, { runConfiguration }),
      ...toImposedPositionFeatures(passationRecord, {
        ...imposedPositionContext,
        profileSkillIds: profileSkillIdsById.get(passationRecord.cell.targetProfileId),
      }),
    });
    if (passationFeatures.length % PROGRESS_EVERY_PASSATIONS === 0) {
      logger.info(`${passationFeatures.length} passations lues`);
    }
  }
  return passationFeatures;
}

/**
 * Analysis of family 2 (analysis plan of family 2): imposed positions, pairing with the family 1 reference,
 * non-inferiority. Reads the bucket only; gives the files to deposit.
 * @param {object} params
 * @param {object} params.storage
 * @param {() => string} params.now
 * @param {string} params.stage
 * @param {object} params.manifest - manifest of the analysis run
 * @param {object} params.runs - see `assertConsistentRuns`
 * @param {string[]} params.simulationIds - family 2 runs
 * @param {object[]} params.simulationManifests
 * @param {object} params.plan - family 2 plan, with `referenceAnalysisId` and `targetProfiles`
 * @param {string[]} params.referenceSimulationIds - family 1 complements simulated for the pairing
 * @param {number} [params.referenceTargetCount] - passations of a completed cell (second round)
 * @param {object} params.logger
 * @returns {Promise<{ files: object[], pages: object[], summary: object }>}
 */
export async function analyseFamily2Passations({
  storage,
  now,
  stage,
  manifest,
  runs,
  simulationIds,
  simulationManifests,
  plan,
  referenceSimulationIds,
  referenceTargetCount = DEFAULT_ROUNDS.secondRoundTo,
  logger,
}) {
  const runConfiguration = buildRunConfiguration({
    versionConfiguration: simulationManifests[0].versionConfiguration ?? null,
    planOverrides: plan.challengesConfiguration,
  });
  const bankEntries = await storage.readJson({ key: buildRunKeys(simulationIds[0]).bank });
  const passationFeatures = await summarizeFamily2Passations({
    storage,
    simulationIds,
    simulationManifests,
    runConfiguration,
    plan,
    bankEntries,
    logger,
  });
  assertNoDuplicatePassations(passationFeatures);

  const referenceRuns = await readReferenceRuns({
    storage,
    referenceAnalysisId: plan.referenceAnalysisId,
    referenceSimulationIds,
  });
  assertReferenceOnSameVersion(runs, referenceRuns.manifests);
  const passationsByCellKey = Map.groupBy(passationFeatures, ({ cellKey }) => cellKey);
  const referenceCellKeyOf = (cellFeatures) => toReferenceCellKey(cellFeatures[0].cell);
  const referenceFeaturesByCellKey = await collectReferenceFeatures({
    storage,
    simulationIds: referenceRuns.simulationIds,
    manifests: referenceRuns.manifests,
    referenceCellKeys: new Set([...passationsByCellKey.values()].map(referenceCellKeyOf)),
  });
  const missingReferenceCellKeys = findMissingReferenceCellKeys(referenceFeaturesByCellKey);
  if (missingReferenceCellKeys.length > 0) {
    throw new Error(
      `Family 1 cells missing from the reference ${plan.referenceAnalysisId}: ${missingReferenceCellKeys.join(', ')}`,
    );
  }
  logger.info(
    `Référence lue : ${[...referenceFeaturesByCellKey.values()].reduce((total, features) => total + features.length, 0)} passations de la famille 1 (lancements ${referenceRuns.simulationIds.join(', ')})`,
  );

  const cellStatistics = [...passationsByCellKey.values()].map((cellFeatures) =>
    summarizeImposedPositionsCell({
      passationFeatures: cellFeatures,
      referencePassationFeatures: referenceFeaturesByCellKey.get(referenceCellKeyOf(cellFeatures)),
      positions: runConfiguration.questionNumberToPickFromSkillList ?? [],
      thresholds: FAMILY_2_THRESHOLDS,
    }),
  );
  return buildFamily2StageOutputs({
    stage,
    manifest,
    runs,
    plan,
    configuration: buildSimulationConfiguration({ plan, runConfiguration }),
    preliminaryChecks: summarizePreliminaryChecks(passationFeatures),
    cellStatistics,
    referenceCountsByCellKey: new Map(
      [...referenceFeaturesByCellKey.entries()].map(([cellKey, features]) => [cellKey, features.length]),
    ),
    referenceTargetCount,
    referenceRange: findReferenceValidityRange({
      referenceResults: referenceRuns.referenceResults,
      // one setting per family 2 plan, the one of its cells
      setting: cellStatistics[0].cell,
    }),
    thresholds: FAMILY_2_THRESHOLDS,
    generatedAt: now(),
  });
}
