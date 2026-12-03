import { buildCellKey } from '../simulate-capacity-estimation/cells.js';
import { countCompetences } from './exposure.js';
import { mean } from './statistics.js';

export const SLOPE_QUESTIONS = 10;

// cell parameter name → algorithm configuration name, when they differ
const CONFIGURATION_NAMES = Object.freeze({ initialCapacity: 'defaultCandidateCapacity' });

/**
 * Configuration the cells of a run were simulated with, cell settings aside: the version, then the plan overrides
 * (same order as `buildChallengesConfiguration`).
 * @param {{ versionConfiguration: object|null, planOverrides: object|null }} params
 *   versionConfiguration is null for runs started before it was recorded in the manifest
 * @returns {object}
 */
export function buildRunConfiguration({ versionConfiguration, planOverrides }) {
  return { ...versionConfiguration, ...planOverrides };
}

/**
 * Value of a setting for a cell: the cell first, then the run configuration (see `buildRunConfiguration`).
 * @param {{ cell: object, runConfiguration: object, name: string }} params
 * @returns {*} the value, or null when neither gives it
 */
export function resolveCellSetting({ cell, runConfiguration, name }) {
  return cell[name] ?? runConfiguration?.[CONFIGURATION_NAMES[name] ?? name] ?? null;
}

/**
 * Number of answers whose competence is among the `gap` previous answers.
 * @param {string[]} competenceIds - in answer order
 * @param {number} gap
 * @returns {number}
 */
export function countCompetenceGapViolations(competenceIds, gap) {
  return competenceIds.filter((competenceId, answerIndex) =>
    competenceIds.slice(Math.max(0, answerIndex - gap), answerIndex).includes(competenceId),
  ).length;
}

/**
 * Summary of one passation, kept in memory instead of the passation itself.
 * @param {object} passationRecord - one line of a passations file
 * @param {{ runConfiguration: object }} context
 * @returns {object}
 */
export function toPassationFeatures(passationRecord, { runConfiguration }) {
  const { cell, passationIndex, seed, answers } = passationRecord;
  const expectedLength = resolveCellSetting({ cell, runConfiguration, name: 'maximumAssessmentLength' });
  const competenceGap = resolveCellSetting({ cell, runConfiguration, name: 'challengesBetweenSameCompetence' });
  const initialCapacity = resolveCellSetting({ cell, runConfiguration, name: 'initialCapacity' });

  const estimates = answers.map((answer) => answer.estimatedCapacity);
  const previousEstimates = [initialCapacity, ...estimates.slice(0, -1)];
  const deltas =
    initialCapacity === null ? [] : estimates.map((estimate, index) => Math.abs(estimate - previousEstimates[index]));
  const lastAnswer = answers.at(-1);

  return {
    cellKey: buildCellKey(cell),
    cell: { ...cell },
    passationIndex,
    seed,
    length: answers.length,
    expectedLength,
    isShort: expectedLength !== null && answers.length < expectedLength,
    finalEstimate: lastAnswer?.estimatedCapacity ?? null,
    finalErrorRate: lastAnswer?.errorRate ?? null,
    error: lastAnswer ? lastAnswer.estimatedCapacity - cell.capacity : null,
    slope: deltas.length >= SLOPE_QUESTIONS ? mean(deltas.slice(0, SLOPE_QUESTIONS)) : null,
    deltas,
    absoluteErrors: estimates.map((estimate) => Math.abs(estimate - cell.capacity)),
    competenceGap,
    gapViolations:
      competenceGap === null
        ? null
        : countCompetenceGapViolations(
            answers.map((answer) => answer.competenceId),
            competenceGap,
          ),
    minimumAvailableChallenges:
      answers.length === 0 ? null : Math.min(...answers.map((answer) => answer.numberOfAvailableChallenges)),
    competenceCounts: countCompetences(answers.map((answer) => answer.competenceId)),
  };
}
