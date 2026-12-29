/**
 * @typedef {import('./index.js').VersionApi} VersionApi
 * @typedef {import('./index.js').SimulatorCalibrationRepository} SimulatorCalibrationRepository
 */

import { EntityValidationError, NotFoundError } from '../../../../shared/domain/errors.js';
import { Answer } from '../models/Answer.js';
import { getCapacityAndErrorRateHistory } from '../services/algorithm-methods/flash.js';

/**
 * @typedef {{ challengeId: string, difficulty: number, discriminant: number }} CalibrationEntry
 * @typedef {{ challengeId: string, answerStatus: string }} PassationAnswer
 * @typedef {{ challengeId: string, capacity: number, errorRate: number }} CapacityStep
 */

/**
 * Capacity and error rate after each answer of each passation, computed by the flash algorithm
 * with the calibrations of the version.
 * @param {object} params
 * @param {number} params.versionId
 * @param {number} [params.initialCapacity] - capacity before the first answer, `defaultCandidateCapacity` of the version when absent
 * @param {number} [params.variationPercent] - `variationPercent` of the version when absent
 * @param {{ answers: PassationAnswer[] }[]} params.passations - answers in the order they were given
 * @param {VersionApi} params.versionApi
 * @param {SimulatorCalibrationRepository} params.simulatorCalibrationRepository
 * @returns {Promise<{ steps: CapacityStep[] }[]>} one result per passation, same order
 */
export async function recalculateSimulatedCapacities({
  versionId,
  initialCapacity,
  variationPercent,
  passations,
  versionApi,
  simulatorCalibrationRepository,
}) {
  const version = await versionApi.getById({ id: versionId });
  if (!version) {
    throw new NotFoundError(`Version ${versionId} not found`);
  }
  const calibrations = await simulatorCalibrationRepository.findByVersionId({ versionId });
  const versionConfiguration = version.challengesConfiguration ?? {};
  return computeCapacities({
    calibrations,
    initialCapacity: initialCapacity ?? versionConfiguration.defaultCandidateCapacity,
    variationPercent: variationPercent ?? versionConfiguration.variationPercent,
    passations,
  });
}

/**
 * @param {object} params
 * @param {ReadonlyArray<CalibrationEntry>} params.calibrations
 * @param {number} [params.initialCapacity] - default of the algorithm when absent
 * @param {number} [params.variationPercent]
 * @param {{ answers: PassationAnswer[] }[]} params.passations
 * @returns {{ steps: CapacityStep[] }[]}
 */
function computeCapacities({ calibrations, initialCapacity, variationPercent, passations }) {
  const challengesById = new Map(
    calibrations.map(({ challengeId, difficulty, discriminant }) => [
      challengeId,
      { id: challengeId, difficulty, discriminant },
    ]),
  );
  assertEveryAnsweredChallengeIsCalibrated({ challengesById, passations });
  return passations.map(({ answers }) => ({
    steps: recalculatePassation({ challengesById, initialCapacity, variationPercent, answers }),
  }));
}

function assertEveryAnsweredChallengeIsCalibrated({ challengesById, passations }) {
  const unknownChallengeIds = [
    ...new Set(
      passations.flatMap(({ answers }) =>
        answers.map(({ challengeId }) => challengeId).filter((challengeId) => !challengesById.has(challengeId)),
      ),
    ),
  ];
  if (unknownChallengeIds.length > 0) {
    throw new EntityValidationError({
      invalidAttributes: [
        {
          attribute: 'passations',
          message: `Challenges not calibrated in the version: ${unknownChallengeIds.join(', ')}`,
        },
      ],
    });
  }
}

function recalculatePassation({ challengesById, initialCapacity, variationPercent, answers }) {
  const answeredChallenges = [...new Set(answers.map(({ challengeId }) => challengeId))].map((challengeId) =>
    challengesById.get(challengeId),
  );
  const history = getCapacityAndErrorRateHistory({
    allAnswers: answers.map(({ challengeId, answerStatus }) => new Answer({ challengeId, result: answerStatus })),
    challenges: answeredChallenges,
    capacity: initialCapacity,
    variationPercent,
  });
  return history.map(({ capacity, errorRate }, index) => ({
    challengeId: answers[index].challengeId,
    capacity,
    errorRate,
  }));
}
