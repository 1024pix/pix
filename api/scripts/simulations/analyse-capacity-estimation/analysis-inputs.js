import { RUN_STATUSES } from '../shared/manifests.js';

/**
 * UUIDs given to `--simulationIds`, comma separated.
 * @param {string} simulationIdsOption
 * @returns {string[]} distinct, in the given order
 */
export function parseSimulationIds(simulationIdsOption) {
  const simulationIds = [
    ...new Set(
      String(simulationIdsOption ?? '')
        .split(',')
        .map((simulationId) => simulationId.trim())
        .filter((simulationId) => simulationId !== ''),
    ),
  ];
  if (simulationIds.length === 0) {
    throw new Error('--simulationIds expects at least one simulation run UUID');
  }
  return simulationIds;
}

/**
 * The runs read by one analysis must be completed, with the same plan and the same version.
 * The previous runs they reuse passations from may have another plan: the simulation checked that their passations
 * are the ones the run would have simulated.
 * @param {object[]} manifests - manifests of the runs to read
 * @returns {{ planName: string, planHash: string, planKeys: string[], versionId: number, reusedSimulationIds: string[] }}
 */
export function assertConsistentRuns(manifests) {
  const notCompleted = manifests.filter((manifest) => manifest.status !== RUN_STATUSES.COMPLETED);
  if (notCompleted.length > 0) {
    const details = notCompleted.map((manifest) => `${manifest.simulationId} (${manifest.status})`).join(', ');
    throw new Error(`Runs not completed, resume them before the analysis: ${details}`);
  }
  const planHashes = new Set(manifests.map((manifest) => manifest.planHash));
  if (planHashes.size > 1) {
    throw new Error(
      `Runs of different plans: ${manifests.map((manifest) => `${manifest.simulationId}=${manifest.planName}`).join(', ')}`,
    );
  }
  const versionIds = new Set(manifests.map((manifest) => manifest.versionId));
  if (versionIds.size > 1) {
    throw new Error(`Runs of different versions: ${[...versionIds].join(', ')}`);
  }
  const [firstManifest] = manifests;
  return {
    planName: firstManifest.planName,
    planHash: firstManifest.planHash,
    planKeys: [...new Set(manifests.map((manifest) => manifest.planKey).filter((planKey) => planKey))],
    versionId: firstManifest.versionId,
    reusedSimulationIds: [
      ...new Set(
        manifests.flatMap((manifest) =>
          (manifest.links?.reusedPassations ?? []).map(({ simulationId }) => simulationId),
        ),
      ),
    ],
  };
}

/**
 * Passations read more than once: the seed depends only on the cell and the passation index,
 * so two runs covering the same indexes give the same passations, which must not be counted twice.
 * @param {{ cellKey: string, passationIndex: number }[]} passationFeatures
 * @returns {string[]} `<cellKey>#<passationIndex>` of every duplicated passation
 */
export function findDuplicatePassations(passationFeatures) {
  const countsByPassation = Map.groupBy(
    passationFeatures,
    ({ cellKey, passationIndex }) => `${cellKey}#${passationIndex}`,
  );
  return [...countsByPassation.entries()]
    .filter(([, passationsOfKey]) => passationsOfKey.length > 1)
    .map(([passationKey]) => passationKey);
}

/**
 * @param {{ cellKey: string, passationIndex: number }[]} passationFeatures
 * @throws when a passation is read more than once (overlapping passation ranges between runs)
 */
export function assertNoDuplicatePassations(passationFeatures) {
  const duplicatePassations = findDuplicatePassations(passationFeatures);
  if (duplicatePassations.length > 0) {
    throw new Error(
      `${duplicatePassations.length} passations read more than once (overlapping passation ranges between runs), e.g. ${duplicatePassations.slice(0, 3).join(', ')}`,
    );
  }
}
