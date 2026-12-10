import * as flashAlgorithmService from '../../../src/certification/evaluation/domain/services/algorithm-methods/flash.js';
import { simulateFlashAssessmentScenario } from '../../../src/certification/evaluation/domain/usecases/simulate-flash-assessment-scenario.js';
import { createAnswerPicker, createChallengePicker } from './pickers.js';
import { buildPassationSeed, buildStreamSeed, createSeededRandom } from './seeded-random.js';

const ANSWER_STREAM = 'answers';
const CHALLENGE_STREAM = 'challenges';

/**
 * Simulates one passation with the same use case as the route, and seeded randomness.
 * No database access: the version and the challenges are given.
 * @param {object} params
 * @param {{ id: number, challengesConfiguration: object }} params.cellVersion - version carrying the cell configuration
 * @param {object[]} params.challenges - calibrated challenges, loaded once
 * @param {{ capacity: number, initialCapacity?: number, variationPercent?: number }} params.cell
 * @param {number} params.passationIndex
 * @param {string} params.locale
 * @param {boolean} [params.accessibilityAdjustmentNeeded]
 * @param {string[]|null} [params.skillIds] - skills of the target profile (family 2), `null` without profile
 * @returns {Promise<{ seed: number, simulationReport: object[] }>}
 */
export async function simulatePassation({
  cellVersion,
  challenges,
  cell,
  passationIndex,
  locale,
  accessibilityAdjustmentNeeded = false,
  skillIds = null,
}) {
  const seed = buildPassationSeed({ capacity: cell.capacity, passationIndex });
  const pickAnswerStatus = createAnswerPicker({
    capacity: cell.capacity,
    nextRandom: createSeededRandom(buildStreamSeed({ passationSeed: seed, streamName: ANSWER_STREAM })),
  });
  const pickChallenge = createChallengePicker({
    probabilityToPickChallenge: cellVersion.challengesConfiguration.defaultProbabilityToPickChallenge,
    nextRandom: createSeededRandom(buildStreamSeed({ passationSeed: seed, streamName: CHALLENGE_STREAM })),
  });

  const simulationReport = await simulateFlashAssessmentScenario({
    locale,
    accessibilityAdjustmentNeeded,
    pickChallenge,
    pickAnswerStatus,
    initialCapacity: cellVersion.challengesConfiguration.defaultCandidateCapacity,
    variationPercent: cellVersion.challengesConfiguration.variationPercent,
    stopAtChallenge: cellVersion.challengesConfiguration.maximumAssessmentLength,
    flashAlgorithmService,
    versionId: cellVersion.id,
    skillIds: skillIds ?? undefined,
    versionApi: { getById: async () => cellVersion },
    calibratedChallengeRepository: { findActiveFlashCompatible: async () => challenges },
  });

  return { seed, simulationReport };
}
