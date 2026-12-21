import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { ChallengeCalibration } from '../../domain/read-models/ChallengeCalibration.js';

/**
 * @param {object} params
 * @param {number[]} params.certificationCourseIds
 * @returns {Promise<Map<number, Array<ChallengeCalibration>>>} the calibrations of the challenges asked, ordered by
 * creation date, by certification course id, without the certification courses having no challenge
 */
export async function findByCertificationCourseIds({ certificationCourseIds }) {
  const knexConn = DomainTransaction.getConnection();
  const challengeCalibrations = await knexConn('certification-challenges')
    .select({
      certificationCourseId: 'courseId',
      challengeId: 'challengeId',
      discriminant: 'discriminant',
      difficulty: 'difficulty',
      certificationChallengeId: 'id',
    })
    .whereIn('courseId', certificationCourseIds)
    .orderBy('createdAt', 'asc');

  const challengeCalibrationsByCertificationCourseId = Map.groupBy(
    challengeCalibrations,
    ({ certificationCourseId }) => certificationCourseId,
  );
  return new Map(
    [...challengeCalibrationsByCertificationCourseId].map(([certificationCourseId, calibrations]) => [
      certificationCourseId,
      _toDomain(calibrations),
    ]),
  );
}

/**
 * @param {Array<object>} challengeCalibrations
 * @returns {Array<ChallengeCalibration>}
 */
function _toDomain(challengeCalibrations) {
  return challengeCalibrations.map((challengeCalibration) => {
    return new ChallengeCalibration({
      ...challengeCalibration,
      id: challengeCalibration.challengeId,
    });
  });
}
