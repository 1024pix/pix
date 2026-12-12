import { isDeepStrictEqual } from 'node:util';

import { RUN_STATUSES } from '../shared/manifests.js';
import { buildCellKey } from './cells.js';

const BATCH_FILE_PATTERN = /^(?<cellKey>.+)_passations-(?<from>\d+)-(?<to>\d+)\.jsonl\.gz$/;

/**
 * Cell and passation range of a batch file (see `buildBatchKey`).
 * @param {string} key - key of the file on the bucket
 * @returns {{ cellKey: string, from: number, to: number }|null} null for a key that is not a batch file
 */
export function parseBatchKey(key) {
  const match = BATCH_FILE_PATTERN.exec(key.slice(key.lastIndexOf('/') + 1));
  return match
    ? { cellKey: match.groups.cellKey, from: Number(match.groups.from), to: Number(match.groups.to) }
    : null;
}

/**
 * UUIDs given to `--reuseSimulationIds`, comma separated.
 * @param {string|undefined} reuseSimulationIdsOption
 * @returns {string[]} distinct, in the given order; empty without the option
 */
export function parseReusedSimulationIds(reuseSimulationIdsOption) {
  return [
    ...new Set(
      String(reuseSimulationIdsOption ?? '')
        .split(',')
        .map((simulationId) => simulationId.trim())
        .filter((simulationId) => simulationId !== ''),
    ),
  ];
}

function isRecorded(value) {
  return value !== null && value !== undefined;
}

// class instances (configuration) and JSON read back from the bucket compare as plain JSON
function toJson(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

/**
 * Reasons why a previous run cannot lend its passations: they are identical to the ones this run would simulate
 * only with the same version, configuration, language, accessibility, grid parameters and bank
 * (the seed depends only on θ and the passation index). A version configuration not recorded in the manifest
 * (runs started before it was) is not compared: see `findReuseWarnings`.
 * @param {object} params
 * @param {{ versionId: number, versionConfiguration: object, plan: object, bankEntries: object[] }} params.current
 * @param {{ manifest: object, plan: object, bankEntries: object[] }} params.reused
 * @returns {string[]} empty when the run can be reused
 */
export function findReuseIncompatibilities({ current, reused }) {
  const { manifest, plan } = reused;
  const checks = [
    [manifest.status === RUN_STATUSES.COMPLETED, `run not completed (${manifest.status})`],
    [manifest.versionId === current.versionId, `version ${manifest.versionId} instead of ${current.versionId}`],
    [
      !isRecorded(manifest.versionConfiguration) ||
        isDeepStrictEqual(toJson(manifest.versionConfiguration), toJson(current.versionConfiguration)),
      'different version configuration',
    ],
    [
      isDeepStrictEqual(toJson(plan.challengesConfiguration ?? {}), toJson(current.plan.challengesConfiguration ?? {})),
      'different challengesConfiguration in the plan',
    ],
    [plan.locale === current.plan.locale, `locale ${plan.locale} instead of ${current.plan.locale}`],
    [
      (plan.accessibilityAdjustmentNeeded ?? false) === (current.plan.accessibilityAdjustmentNeeded ?? false),
      'different accessibilityAdjustmentNeeded',
    ],
    [
      isDeepStrictEqual(Object.keys(plan.grid).toSorted(), Object.keys(current.plan.grid).toSorted()),
      'different grid parameters (cell keys would not match)',
    ],
    [isDeepStrictEqual(toJson(reused.bankEntries), toJson(current.bankEntries)), 'different bank (banque.json)'],
  ];
  return checks.filter(([isCompatible]) => !isCompatible).map(([, reason]) => reason);
}

/**
 * What could not be checked before reusing a run, to say in the logs: the version configuration of a run started
 * before it was recorded in the manifest (only its version id is compared), and another deployed commit
 * (the code of the algorithm may have changed).
 * @param {object} params
 * @param {{ deployedCommit: string|null }} params.current
 * @param {{ simulationId: string, manifest: object }} params.reused
 * @returns {string[]}
 */
export function findReuseWarnings({ current, reused }) {
  const { simulationId, manifest } = reused;
  return [
    isRecorded(manifest.versionConfiguration)
      ? null
      : `Lancement réutilisé ${simulationId} : configuration de la version non enregistrée, seul son identifiant (${manifest.versionId}) est comparé`,
    manifest.deployedCommit === current.deployedCommit
      ? null
      : `Lancement réutilisé ${simulationId} simulé avec le commit ${manifest.deployedCommit}, celui-ci avec ${current.deployedCommit} : vérifier que le code de l’algorithme n’a pas changé`,
  ].filter((warning) => warning !== null);
}

/**
 * @param {{ from: number, to: number }[]} ranges - passation ranges of the batches of one cell
 * @param {{ from: number, to: number }} wanted
 * @returns {boolean} true when the ranges cover every passation index from `from` (included) to `to` (excluded)
 */
export function coversRange(ranges, { from, to }) {
  const coveredUpTo = ranges
    .toSorted((first, second) => first.from - second.from)
    .reduce((cursor, range) => (range.from <= cursor && range.to > cursor ? range.to : cursor), from);
  return coveredUpTo >= to;
}

/**
 * Splits the cells of a run between the ones whose passations a previous run already deposited for the whole range
 * (first reused run that covers it, in the given order) and the ones to simulate.
 * @param {object} params
 * @param {object[]} params.cells - cells of the run
 * @param {number} params.from
 * @param {number} params.to
 * @param {{ simulationId: string, depositedKeys: string[] }[]} params.reusedRuns
 * @returns {{ cellsToSimulate: object[], reusedPassations: { simulationId: string, cellKeys: string[] }[] }}
 */
export function splitReusedCells({ cells, from, to, reusedRuns }) {
  const rangesByRun = reusedRuns.map(({ simulationId, depositedKeys }) => ({
    simulationId,
    rangesByCellKey: Map.groupBy(
      depositedKeys.map(parseBatchKey).filter((batch) => batch !== null),
      (batch) => batch.cellKey,
    ),
  }));
  const assignments = cells.map((cell) => {
    const cellKey = buildCellKey(cell);
    const coveringRun = rangesByRun.find(({ rangesByCellKey }) =>
      coversRange(rangesByCellKey.get(cellKey) ?? [], { from, to }),
    );
    return { cell, cellKey, simulationId: coveringRun?.simulationId ?? null };
  });
  return {
    cellsToSimulate: assignments.filter(({ simulationId }) => simulationId === null).map(({ cell }) => cell),
    reusedPassations: reusedRuns
      .map(({ simulationId }) => ({
        simulationId,
        cellKeys: assignments
          .filter((assignment) => assignment.simulationId === simulationId)
          .map(({ cellKey }) => cellKey),
      }))
      .filter(({ cellKeys }) => cellKeys.length > 0),
  };
}

/**
 * Batch files of a reused run that hold passations of the reused cells within the range of the run.
 * @param {object} params
 * @param {string[]} params.depositedKeys - batch files of the reused run
 * @param {string[]} params.cellKeys - cells reused from this run
 * @param {number} params.from
 * @param {number} params.to
 * @returns {string[]}
 */
export function selectReusedBatchKeys({ depositedKeys, cellKeys, from, to }) {
  const reusedCellKeys = new Set(cellKeys);
  return depositedKeys.filter((key) => {
    const batch = parseBatchKey(key);
    return batch !== null && reusedCellKeys.has(batch.cellKey) && batch.from < to && batch.to > from;
  });
}
