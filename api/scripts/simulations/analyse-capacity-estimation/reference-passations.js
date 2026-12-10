import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { buildAnalysisKeys, readRunPassations, readSimulationManifests } from './analysis-run.js';

/**
 * Part of a family 1 passation needed to pair it (analysis plan of family 2, section 1): e' = θ̂' − θ, its seed,
 * and its final errorRate (coverage of family 1, shown next to I3).
 * @param {{ cell: object, passationIndex: number, seed: number, answers: { estimatedCapacity: number, errorRate: number }[] }} passationRecord
 * @returns {{ cellKey: string, passationIndex: number, seed: number, error: number|null, finalErrorRate: number|null }}
 */
export function toReferenceFeatures({ cell, passationIndex, seed, answers }) {
  const lastAnswer = answers.at(-1);
  return {
    cellKey: buildCellKey(cell),
    passationIndex,
    seed,
    error: lastAnswer ? lastAnswer.estimatedCapacity - cell.capacity : null,
    finalErrorRate: lastAnswer?.errorRate ?? null,
  };
}

/**
 * Family 1 cells with no passation in the reference: the family 2 cell has no twin (other θ, setting or grid),
 * pairing is impossible (code plan of family 2, section 2).
 * @param {Map<string, object[]>} referenceFeaturesByCellKey - see `groupReferenceFeatures`
 * @returns {string[]}
 */
export function findMissingReferenceCellKeys(referenceFeaturesByCellKey) {
  return [...referenceFeaturesByCellKey.entries()]
    .filter(([, referenceFeatures]) => referenceFeatures.length === 0)
    .map(([cellKey]) => cellKey);
}

/**
 * Reference passations of the needed family 1 cells, by cell key; a passation read twice (runs overlapping) is an error.
 * @param {object[]} referenceFeatures - see `toReferenceFeatures`
 * @param {Set<string>} referenceCellKeys - family 1 cells paired with the family 2 cells
 * @returns {Map<string, object[]>} passations of each needed cell (empty for a cell without passation)
 */
export function groupReferenceFeatures(referenceFeatures, referenceCellKeys) {
  const neededFeatures = referenceFeatures.filter(({ cellKey }) => referenceCellKeys.has(cellKey));
  const featureKeys = neededFeatures.map(({ cellKey, passationIndex }) => `${cellKey}#${passationIndex}`);
  const duplicateKeys = [...new Set(featureKeys.filter((key, index) => featureKeys.indexOf(key) !== index))];
  if (duplicateKeys.length > 0) {
    throw new Error(`Reference passations read twice: ${duplicateKeys.slice(0, 5).join(', ')}`);
  }
  const featuresByCellKey = Map.groupBy(neededFeatures, ({ cellKey }) => cellKey);
  return new Map([...referenceCellKeys].map((cellKey) => [cellKey, featuresByCellKey.get(cellKey) ?? []]));
}

/**
 * Validity range of family 1 for a setting (`heldRange` of its final analysis): the family 2 profile is judged there.
 * @param {{ referenceResults: { settings?: object[] }, setting: { initialCapacity: number, variationPercent: number } }} params
 * @returns {[number, number]|null} null when family 1 did not test the setting or holds no range for it
 */
export function findReferenceValidityRange({ referenceResults, setting }) {
  const referenceSetting = (referenceResults.settings ?? []).find(
    (candidate) =>
      candidate.setting.initialCapacity === setting.initialCapacity &&
      candidate.setting.variationPercent === setting.variationPercent,
  );
  return referenceSetting?.heldRange ?? null;
}

/**
 * Simulation runs of the family 1 reference: those read by its final analysis (`resultats.json`), then the
 * complements simulated for the pairing (family 2 second round).
 * @param {{ storage: object, referenceAnalysisId: string, referenceSimulationIds: string[] }} params
 * @returns {Promise<{ simulationIds: string[], manifests: object[], referenceResults: object }>}
 */
export async function readReferenceRuns({ storage, referenceAnalysisId, referenceSimulationIds }) {
  const referenceResults = await storage
    .readJson({ key: buildAnalysisKeys(referenceAnalysisId).results })
    .catch((readError) => {
      throw new Error(`Reference analysis ${referenceAnalysisId} not found on the bucket`, { cause: readError });
    });
  const simulationIds = [...referenceResults.simulationIds, ...referenceSimulationIds];
  return { simulationIds, manifests: await readSimulationManifests({ storage, simulationIds }), referenceResults };
}

/**
 * Reads, as a stream, the passations of the reference runs, and keeps only what pairing needs for the needed cells.
 * @param {{ storage: object, simulationIds: string[], manifests: object[], referenceCellKeys: Set<string> }} params
 * @returns {Promise<Map<string, object[]>>}
 */
export async function collectReferenceFeatures({ storage, simulationIds, manifests, referenceCellKeys }) {
  const referenceFeatures = [];
  for await (const passationRecord of readRunPassations({ storage, simulationIds, manifests })) {
    const features = toReferenceFeatures(passationRecord);
    if (referenceCellKeys.has(features.cellKey)) {
      referenceFeatures.push(features);
    }
  }
  return groupReferenceFeatures(referenceFeatures, referenceCellKeys);
}
