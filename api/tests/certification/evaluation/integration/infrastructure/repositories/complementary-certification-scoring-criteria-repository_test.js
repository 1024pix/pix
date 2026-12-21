import { expect } from 'chai';

import * as complementaryCertificationScoringCriteriaRepository from '../../../../../../src/certification/evaluation/infrastructure/repositories/complementary-certification-scoring-criteria-repository.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Evaluation | Integration | Infrastructure | Repositories | ComplementaryCertificationScoringCriteria', function () {
  describe('#findByCertificationCourseIds', function () {
    it('returns the scoring criteria by certification course', async function () {
      // given
      const complementaryCertification = databaseBuilder.factory.buildComplementaryCertification.clea({
        minimumReproducibilityRate: 70,
        minimumReproducibilityRateLowerLevel: 60,
      });
      const badge = databaseBuilder.factory.buildBadge({ key: 'CLEA_BADGE', isCertifiable: true });
      const complementaryCertificationBadgeId = databaseBuilder.factory.buildComplementaryCertificationBadge({
        badgeId: badge.id,
        complementaryCertificationId: complementaryCertification.id,
        minimumEarnedPix: 70,
      }).id;
      const certificationCourseId = databaseBuilder.factory.buildCertificationCourse().id;
      const certificationCourseIdWithoutComplementary = databaseBuilder.factory.buildCertificationCourse().id;
      const otherCertificationCourseId = databaseBuilder.factory.buildCertificationCourse().id;
      const complementaryCertificationCourseId = databaseBuilder.factory.buildComplementaryCertificationCourse({
        certificationCourseId,
        complementaryCertificationBadgeId,
        complementaryCertificationId: complementaryCertification.id,
      }).id;
      databaseBuilder.factory.buildComplementaryCertificationCourse({
        certificationCourseId: otherCertificationCourseId,
        complementaryCertificationBadgeId,
        complementaryCertificationId: complementaryCertification.id,
      });
      await databaseBuilder.commit();

      // when
      const criteriaByCertificationCourseId =
        await complementaryCertificationScoringCriteriaRepository.findByCertificationCourseIds({
          certificationCourseIds: [certificationCourseId, certificationCourseIdWithoutComplementary],
        });

      // then
      expect(criteriaByCertificationCourseId).to.deep.equal(
        new Map([
          [
            certificationCourseId,
            [
              domainBuilder.certification.evaluation.buildComplementaryCertificationScoringCriteria({
                complementaryCertificationCourseId,
                complementaryCertificationBadgeId,
                complementaryCertificationBadgeKey: 'CLEA_BADGE',
                minimumReproducibilityRate: 70,
                minimumReproducibilityRateLowerLevel: 60,
                minimumEarnedPix: 70,
              }),
            ],
          ],
        ]),
      );
    });
  });
});
