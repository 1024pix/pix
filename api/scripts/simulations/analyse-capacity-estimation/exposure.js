import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { round } from './statistics.js';

/**
 * Number of answers per competence in one passation.
 * @param {string[]} competenceIds - in answer order
 * @returns {Record<string, number>}
 */
export function countCompetences(competenceIds) {
  return competenceIds.reduce(
    (counts, competenceId) => ({ ...counts, [competenceId]: (counts[competenceId] ?? 0) + 1 }),
    {},
  );
}

/**
 * Key of the setting of a cell: every cell parameter except the true capacity.
 * @param {object} cell
 * @returns {string}
 */
export function toSettingKeyOfCell(cell) {
  return buildCellKey(Object.fromEntries(Object.entries(cell).filter(([key]) => key !== 'capacity')));
}

function addToSetOf(setsByKey, key, values) {
  const valuesOfKey = setsByKey.get(key) ?? new Set();
  values.forEach((value) => valuesOfKey.add(value));
  setsByKey.set(key, valuesOfKey);
}

/**
 * Distinct challenges seen, by cell and by setting (all true capacities of the setting).
 * Kept apart from the passation features: only the sets of challenge ids stay in memory, not one list per passation.
 * The collector is the only mutable state of the analysis, filled while the passations are read.
 * @returns {{ add: (passationRecord: object) => void, countByCell: () => Map<string, number>, countBySetting: () => Map<string, number> }}
 */
export function createChallengeExposureCollector() {
  const challengeIdsByCell = new Map();
  const challengeIdsBySetting = new Map();
  const toCounts = (setsByKey) => new Map([...setsByKey.entries()].map(([key, values]) => [key, values.size]));
  return {
    add({ cell, answers }) {
      const challengeIds = answers.map((answer) => answer.challengeId);
      addToSetOf(challengeIdsByCell, buildCellKey(cell), challengeIds);
      addToSetOf(challengeIdsBySetting, toSettingKeyOfCell(cell), challengeIds);
    },
    countByCell: () => toCounts(challengeIdsByCell),
    countBySetting: () => toCounts(challengeIdsBySetting),
  };
}

/**
 * Compares two competence indexes as numbers, part by part: 1.2 < 1.10 < 2.1.
 * @param {string} firstIndex
 * @param {string} secondIndex
 * @returns {number}
 */
export function compareCompetenceIndexes(firstIndex, secondIndex) {
  const firstParts = firstIndex.split('.').map(Number);
  const secondParts = secondIndex.split('.').map(Number);
  const length = Math.max(firstParts.length, secondParts.length);
  const differingPart = Array.from(
    { length },
    (_, partIndex) => (firstParts[partIndex] ?? 0) - (secondParts[partIndex] ?? 0),
  ).find((difference) => difference !== 0);
  return differingPart ?? 0;
}

/**
 * Competences seen, labelled by their index (1.1, 1.2…) and in ascending index order;
 * a competence missing from the referential keeps its id as label and comes last.
 * @param {string[]} competenceIds
 * @param {Map<string, string>} indexByCompetenceId - e.g. recXXX → '1.1'
 * @returns {{ competenceId: string, label: string }[]}
 */
export function orderCompetences(competenceIds, indexByCompetenceId) {
  const competences = competenceIds.map((competenceId) => ({
    competenceId,
    index: indexByCompetenceId.get(competenceId) ?? null,
  }));
  const indexedCompetences = competences
    .filter(({ index }) => index !== null)
    .toSorted((first, second) => compareCompetenceIndexes(first.index, second.index));
  const unknownCompetences = competences
    .filter(({ index }) => index === null)
    .toSorted((first, second) => first.competenceId.localeCompare(second.competenceId));
  return [
    ...indexedCompetences.map(({ competenceId, index }) => ({ competenceId, label: index })),
    ...unknownCompetences.map(({ competenceId }) => ({ competenceId, label: competenceId })),
  ];
}

function mean(values) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function summarizeCellExposure(passationFeatures, competenceIds, distinctChallenges) {
  const [{ cellKey, cell }] = passationFeatures;
  const distinctCompetenceCounts = passationFeatures.map((features) => Object.keys(features.competenceCounts).length);
  return {
    cellKey,
    cell: { ...cell },
    n: passationFeatures.length,
    distinctChallenges,
    meanDistinctCompetences: round(mean(distinctCompetenceCounts), 2),
    minDistinctCompetences: Math.min(...distinctCompetenceCounts),
    meanCompetenceCounts: competenceIds.map((competenceId) =>
      round(mean(passationFeatures.map((features) => features.competenceCounts[competenceId] ?? 0)), 2),
    ),
  };
}

/**
 * Exposure of challenges and competences, for the final results:
 * - per setting: distinct challenges seen over all its true capacities;
 * - per cell: distinct challenges, mean and minimum number of distinct competences in a passation,
 *   and mean number of answers per competence in a passation, competences in ascending index order (1.1, 1.2…).
 * @param {object} params
 * @param {object[]} params.passationFeatures - see `toPassationFeatures` (with `competenceCounts`)
 * @param {Map<string, number>} params.distinctChallengesByCell
 * @param {Map<string, number>} params.distinctChallengesBySetting
 * @param {Map<string, string>} [params.indexByCompetenceId] - competence index (1.1…) by id, from the referential
 * @returns {{ competences: { competenceId: string, label: string }[], settings: object[], cells: object[] }}
 */
export function summarizeExposure({
  passationFeatures,
  distinctChallengesByCell,
  distinctChallengesBySetting,
  indexByCompetenceId = new Map(),
}) {
  const competences = orderCompetences(
    [...new Set(passationFeatures.flatMap((features) => Object.keys(features.competenceCounts)))],
    indexByCompetenceId,
  );
  const competenceIds = competences.map(({ competenceId }) => competenceId);
  const cells = [...Map.groupBy(passationFeatures, (features) => features.cellKey).values()].map((cellFeatures) =>
    summarizeCellExposure(cellFeatures, competenceIds, distinctChallengesByCell.get(cellFeatures[0].cellKey) ?? 0),
  );
  const settings = [...Map.groupBy(cells, (cell) => toSettingKeyOfCell(cell.cell)).entries()].map(
    ([settingKey, cellsOfSetting]) => ({
      settingKey,
      setting: Object.fromEntries(Object.entries(cellsOfSetting[0].cell).filter(([key]) => key !== 'capacity')),
      distinctChallenges: distinctChallengesBySetting.get(settingKey) ?? 0,
    }),
  );
  return { competences, settings, cells };
}
