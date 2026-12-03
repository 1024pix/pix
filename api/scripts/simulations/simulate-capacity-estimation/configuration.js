import Joi from 'joi';

import { FlashAssessmentAlgorithmConfiguration } from '../../../src/certification/shared/domain/models/FlashAssessmentAlgorithmConfiguration.js';
import { buildCellKey } from './cells.js';

const ALGORITHM_CONFIGURATION_KEYS = [
  'maximumAssessmentLength',
  'challengesBetweenSameCompetence',
  'limitToOneQuestionPerTube',
  'enablePassageByAllCompetences',
  'variationPercent',
  'defaultCandidateCapacity',
  'defaultProbabilityToPickChallenge',
  'earlyStopConsecutiveFailures',
  'earlyStopMinimumLength',
  'earlyStopCapacityThreshold',
  'earlyStopConfidence',
  'questionNumberToPickFromSkillList',
];

// `initialCapacity` is the cell name for the algorithm's `defaultCandidateCapacity`
// `capacity` is the true capacity (θ) of the simulated candidate, not an algorithm setting
const CELL_ONLY_KEYS = ['initialCapacity', 'capacity'];

const GRID_KEYS = [...CELL_ONLY_KEYS, ...ALGORITHM_CONFIGURATION_KEYS];

// keys whose `null` in the plan means "remove the key" (the configuration schema refuses `null`)
const REMOVABLE_KEYS = ['questionNumberToPickFromSkillList'];

const DECIMALS_KEPT_IN_RANGES = 10;

const rangeSchema = Joi.object({
  from: Joi.number().required(),
  to: Joi.number().required(),
  step: Joi.number().greater(0).required(),
}).custom((range, helpers) => (range.to < range.from ? helpers.error('any.invalid') : range));

const gridValuesSchema = Joi.alternatives().try(Joi.array().min(1).items(Joi.any()), rangeSchema);

// true capacities from the bank: from floor of the rank-th lowest difficulty to ceil of the rank-th highest one
const bankRangeSchema = Joi.object({
  fromBank: Joi.object({ rank: Joi.number().integer().min(1).required() }).required(),
  step: Joi.number().greater(0).required(),
});

const gridSchemaByKey = Object.fromEntries(
  GRID_KEYS.map((key) => [
    key,
    key === 'capacity' ? Joi.alternatives().try(gridValuesSchema, bankRangeSchema) : gridValuesSchema,
  ]),
);

const simulationPlanSchema = Joi.object({
  name: Joi.string().required(),
  locale: Joi.string().required(),
  accessibilityAdjustmentNeeded: Joi.boolean().default(false),
  challengesConfiguration: Joi.object(
    Object.fromEntries(ALGORITHM_CONFIGURATION_KEYS.map((key) => [key, Joi.any()])),
  ).default({}),
  grid: Joi.object(gridSchemaByKey)
    .required()
    .custom((grid, helpers) => (grid.capacity === undefined ? helpers.error('any.required') : grid)),
});

/**
 * Validates a simulation plan read from its JSON file.
 * @param {object} simulationPlanJson
 * @returns {object} the validated plan, with defaults applied
 */
export function parseSimulationPlan(simulationPlanJson) {
  const { error, value } = simulationPlanSchema.validate(simulationPlanJson, { abortEarly: false });
  if (error) {
    throw new Error(`Invalid simulation plan: ${error.details.map(({ message }) => message).join('; ')}`);
  }
  return value;
}

function roundRangeValue(value) {
  return Number(value.toFixed(DECIMALS_KEPT_IN_RANGES));
}

/**
 * @param {{ from: number, to: number, step: number }} range
 * @returns {number[]} values from `from` to `to` (included), without floating point drift
 */
export function expandRange({ from, to, step }) {
  const numberOfSteps = Math.floor(roundRangeValue((to - from) / step));
  return Array.from({ length: numberOfSteps + 1 }, (_, stepIndex) => roundRangeValue(from + stepIndex * step));
}

function toGridValues(gridValues) {
  return Array.isArray(gridValues) ? gridValues : expandRange(gridValues);
}

/**
 * Cartesian product of the grid: one cell per combination of values.
 * @param {Record<string, Array|{from: number, to: number, step: number}>} grid
 * @returns {object[]} cells
 */
export function expandGrid(grid) {
  return Object.entries(grid).reduce(
    (partialCells, [key, gridValues]) =>
      partialCells.flatMap((partialCell) =>
        toGridValues(gridValues).map((value) => ({ ...partialCell, [key]: value })),
      ),
    [{}],
  );
}

function toAlgorithmSettings(cell) {
  const { initialCapacity, ...otherSettings } = cell;
  const algorithmSettings = Object.fromEntries(
    Object.entries(otherSettings).filter(([key]) => ALGORITHM_CONFIGURATION_KEYS.includes(key)),
  );
  return initialCapacity === undefined
    ? algorithmSettings
    : { ...algorithmSettings, defaultCandidateCapacity: initialCapacity };
}

function withoutRemovedKeys(configuration) {
  return Object.fromEntries(
    Object.entries(configuration).filter(([key, value]) => !(REMOVABLE_KEYS.includes(key) && value === null)),
  );
}

/**
 * Configuration of a cell: version, then plan overrides, then cell settings.
 * @param {object} params
 * @param {object} params.versionConfiguration - `challengesConfiguration` of the loaded version
 * @param {object} params.planOverrides - `challengesConfiguration` of the simulation plan
 * @param {object} params.cell
 * @returns {FlashAssessmentAlgorithmConfiguration}
 */
export function buildChallengesConfiguration({ versionConfiguration, planOverrides, cell }) {
  const mergedConfiguration = { ...versionConfiguration, ...planOverrides, ...toAlgorithmSettings(cell) };
  return new FlashAssessmentAlgorithmConfiguration(withoutRemovedKeys(mergedConfiguration));
}

/**
 * Version as seen by the use case: only its id (to load calibrated challenges)
 * and its configuration are read. The loaded version is left untouched.
 * @param {{ id: number }} version
 * @param {FlashAssessmentAlgorithmConfiguration} challengesConfiguration
 * @returns {{ id: number, challengesConfiguration: FlashAssessmentAlgorithmConfiguration }}
 */
export function withChallengesConfiguration(version, challengesConfiguration) {
  return Object.freeze({ id: version.id, challengesConfiguration });
}

/**
 * Builds the configuration of every cell up front, so that an invalid plan fails before the run starts
 * instead of at its first invalid cell, possibly hours later.
 * @param {object} params
 * @param {object} params.versionConfiguration
 * @param {object} params.planOverrides
 * @param {object[]} params.cells
 * @throws listing every cell whose configuration is invalid
 */
export function assertValidCellConfigurations({ versionConfiguration, planOverrides, cells }) {
  const invalidCells = cells.flatMap((cell) => {
    try {
      buildChallengesConfiguration({ versionConfiguration, planOverrides, cell });
      return [];
    } catch (configurationError) {
      return [`${buildCellKey(cell)} (${configurationError.message})`];
    }
  });
  if (invalidCells.length > 0) {
    throw new Error(`Invalid cell configurations: ${invalidCells.join('; ')}`);
  }
}
