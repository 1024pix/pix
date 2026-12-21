import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { ComplementaryCertificationScoringCriteria } from '../../domain/models/ComplementaryCertificationScoringCriteria.js';

export async function findByCertificationCourseId({ certificationCourseId }) {
  const criteriaByCertificationCourseId = await findByCertificationCourseIds({
    certificationCourseIds: [certificationCourseId],
  });
  return criteriaByCertificationCourseId.get(certificationCourseId) ?? [];
}

/**
 * @param {object} params
 * @param {number[]} params.certificationCourseIds
 * @returns {Promise<Map<number, ComplementaryCertificationScoringCriteria[]>>} the scoring criteria by certification
 * course id, without the certification courses having no complementary certification
 */
export async function findByCertificationCourseIds({ certificationCourseIds }) {
  const knexConn = DomainTransaction.getConnection();
  const results = await knexConn('complementary-certification-courses')
    .select({
      certificationCourseId: 'complementary-certification-courses.certificationCourseId',
      complementaryCertificationCourseId: 'complementary-certification-courses.id',
      complementaryCertificationBadgeId: 'complementary-certification-courses.complementaryCertificationBadgeId',
      // Both reproducibility values are used only by V2 scoring
      // V3 has no notion of reproducibility rate and only uses minimumEarnedPix, through DoubleCertificationScoring
      // Both of these columns can only be removed on V2 scoring depreciation
      minimumReproducibilityRate: 'complementary-certifications.minimumReproducibilityRate',
      minimumReproducibilityRateLowerLevel: 'complementary-certifications.minimumReproducibilityRateLowerLevel',
      complementaryCertificationBadgeKey: 'badges.key',
      minimumEarnedPix: 'complementary-certification-badges.minimumEarnedPix',
    })
    .join(
      'complementary-certification-badges',
      'complementary-certification-badges.id',
      'complementary-certification-courses.complementaryCertificationBadgeId',
    )
    .join(
      'complementary-certifications',
      'complementary-certifications.id',
      'complementary-certification-badges.complementaryCertificationId',
    )
    .join('badges', 'badges.id', 'complementary-certification-badges.badgeId')
    .whereIn('complementary-certification-courses.certificationCourseId', certificationCourseIds);

  const resultsByCertificationCourseId = Map.groupBy(results, ({ certificationCourseId }) => certificationCourseId);
  return new Map(
    [...resultsByCertificationCourseId].map(([certificationCourseId, criteria]) => [
      certificationCourseId,
      criteria.map(_toDomain),
    ]),
  );
}

function _toDomain({
  complementaryCertificationCourseId,
  complementaryCertificationBadgeId,
  complementaryCertificationBadgeKey,
  minimumReproducibilityRate,
  minimumReproducibilityRateLowerLevel,
  minimumEarnedPix,
}) {
  return new ComplementaryCertificationScoringCriteria({
    complementaryCertificationCourseId,
    complementaryCertificationBadgeId,
    complementaryCertificationBadgeKey,
    minimumReproducibilityRate: Number(minimumReproducibilityRate),
    minimumReproducibilityRateLowerLevel: Number(minimumReproducibilityRateLowerLevel),
    minimumEarnedPix,
  });
}
