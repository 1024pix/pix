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
// `targetProfileId` names the target profile whose skills are given to the algorithm (family 2)
const CELL_ONLY_KEYS = ['initialCapacity', 'capacity', 'targetProfileId'];

const GRID_KEYS = [...CELL_ONLY_KEYS, ...ALGORITHM_CONFIGURATION_KEYS];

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

// family 3: θ_seuil of the early stop and the capacities around it, computed from the bank when the run starts
const earlyStopThresholdRangeSchema = Joi.object({
  aroundEarlyStopThreshold: Joi.object({
    easiestShare: Joi.number().greater(0).max(1).required(),
    successRate: Joi.number().greater(0).less(1).required(),
    indifferenceZone: Joi.number().greater(0).required(),
  }).required(),
});

const gridSchemaByKey = Object.fromEntries(
  GRID_KEYS.map((key) => [
    key,
    key === 'capacity'
      ? Joi.alternatives().try(gridValuesSchema, bankRangeSchema, earlyStopThresholdRangeSchema)
      : gridValuesSchema,
  ]),
);

const targetProfileSchema = Joi.object({
  id: Joi.string().required(),
  skillIds: Joi.array().min(1).unique().items(Joi.string()).required(),
});

// family 3: configurations of R4 explored a posteriori, θ_seuil and δ being those of the capacities around θ_seuil
const earlyStopSchema = Joi.object({
  grid: Joi.object({
    earlyStopConsecutiveFailures: Joi.array().min(1).unique().items(Joi.number().integer().min(1)).required(),
    earlyStopMinimumLength: Joi.array().min(1).unique().items(Joi.number().integer().min(1)).required(),
    earlyStopConfidence: Joi.array().min(1).unique().items(Joi.number().greater(0).less(1)).required(),
  }).required(),
  // passations of the tuning series (0 to tuningTo), then of the validation series (tuningTo to validationTo)
  rounds: Joi.object({
    tuningTo: Joi.number().integer().min(1).required(),
    validationTo: Joi.number().integer().greater(Joi.ref('tuningTo')).required(),
  }),
});

const simulationPlanSchema = Joi.object({
  name: Joi.string().required(),
  earlyStop: earlyStopSchema,
  referenceAnalysisId: Joi.string().guid(),
  targetProfiles: Joi.array().min(1).unique('id').items(targetProfileSchema),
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
  const targetProfileErrors = listTargetProfileErrors(value);
  if (targetProfileErrors.length > 0) {
    throw new Error(`Invalid simulation plan: ${targetProfileErrors.join('; ')}`);
  }
  const earlyStopErrors = listEarlyStopErrors(value);
  if (earlyStopErrors.length > 0) {
    throw new Error(`Invalid simulation plan: ${earlyStopErrors.join('; ')}`);
  }
  return value;
}

/**
 * A simulation plan of family 2 names target profiles (`targetProfiles`), family 1 does not.
 * @param {object} plan
 * @returns {boolean}
 */
export function isFamily2Plan(plan) {
  return Array.isArray(plan.targetProfiles) && plan.targetProfiles.length > 0;
}

/**
 * A simulation plan of family 3 explores configurations of R4 (`earlyStop`); it also names the target profiles of
 * family 2, whose passations it reuses: check it before `isFamily2Plan`.
 * @param {object} plan
 * @returns {boolean}
 */
export function isFamily3Plan(plan) {
  return plan.earlyStop !== undefined;
}

/**
 * A family 3 plan simulates the capacities around θ_seuil: the criteria of R4 are judged there.
 * @param {object} plan - plan validated by its schema, before its grid is resolved
 * @returns {string[]} errors, empty when consistent
 */
export function listEarlyStopErrors(plan) {
  return isFamily3Plan(plan) && !plan.grid.capacity.aroundEarlyStopThreshold
    ? ['earlyStop needs the capacities around θ_seuil (grid.capacity.aroundEarlyStopThreshold)']
    : [];
}

function hasImposedPositions(plan) {
  const planPositions = plan.challengesConfiguration.questionNumberToPickFromSkillList;
  const gridPositions = plan.grid.questionNumberToPickFromSkillList;
  return Boolean(planPositions) || (Array.isArray(gridPositions) && gridPositions.some(Boolean));
}

/**
 * Target profiles of a plan: each grid `targetProfileId` names a profile of `targetProfiles`, and imposed
 * positions come with a profile (without skills, the algorithm rule of imposed positions fails).
 * @param {object} plan - plan validated by its schema
 * @returns {string[]} errors, empty when the target profiles are consistent
 */
export function listTargetProfileErrors(plan) {
  const gridProfileIds = plan.grid.targetProfileId;
  if (gridProfileIds === undefined) {
    return hasImposedPositions(plan)
      ? ['imposed positions (questionNumberToPickFromSkillList) need a grid targetProfileId']
      : [];
  }
  if (!Array.isArray(gridProfileIds)) {
    return ['grid targetProfileId must be a list of profile ids'];
  }
  const knownProfileIds = new Set((plan.targetProfiles ?? []).map(({ id }) => id));
  return gridProfileIds
    .filter((profileId) => !knownProfileIds.has(profileId))
    .map((profileId) => `unknown target profile in the grid: ${profileId}`);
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
  return new FlashAssessmentAlgorithmConfiguration(mergedConfiguration);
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
