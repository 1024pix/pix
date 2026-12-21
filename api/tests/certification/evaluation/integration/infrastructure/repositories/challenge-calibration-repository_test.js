import { expect } from 'chai';

import { findByCertificationCourseIds } from '../../../../../../src/certification/evaluation/infrastructure/repositories/challenge-calibration-repository.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Integration | Infrastructure | Repository | ChallengeCalibrationRepository', function () {
  describe('#findByCertificationCourseIds', function () {
    it('returns the challenge calibrations ordered by creation date, by certification course', async function () {
      // given
      const firstCertificationCourseId = databaseBuilder.factory.buildCertificationCourse().id;
      const secondCertificationCourseId = databaseBuilder.factory.buildCertificationCourse().id;
      const certificationCourseIdWithoutChallenge = databaseBuilder.factory.buildCertificationCourse().id;
      const otherCertificationCourseId = databaseBuilder.factory.buildCertificationCourse().id;
      databaseBuilder.factory.buildCertificationChallenge({
        id: 1,
        challengeId: 'challenge_id_1',
        courseId: firstCertificationCourseId,
        discriminant: 1.1,
        difficulty: 1,
        createdAt: new Date('2020-01-01T00:00:00Z'),
      });
      databaseBuilder.factory.buildCertificationChallenge({
        id: 3,
        challengeId: 'challenge_id_3',
        courseId: firstCertificationCourseId,
        discriminant: 1.2,
        difficulty: 1,
        createdAt: new Date('2020-01-03T00:00:00Z'),
      });
      databaseBuilder.factory.buildCertificationChallenge({
        id: 2,
        challengeId: 'challenge_id_2',
        courseId: firstCertificationCourseId,
        discriminant: 1.2,
        difficulty: 1,
        createdAt: new Date('2020-01-02T00:00:00Z'),
      });
      databaseBuilder.factory.buildCertificationChallenge({
        id: 4,
        challengeId: 'challenge_id_4',
        courseId: secondCertificationCourseId,
        discriminant: 0.5,
        difficulty: 2,
      });
      databaseBuilder.factory.buildCertificationChallenge({ courseId: otherCertificationCourseId });
      await databaseBuilder.commit();

      // when
      const challengeCalibrationsByCertificationCourseId = await findByCertificationCourseIds({
        certificationCourseIds: [
          firstCertificationCourseId,
          secondCertificationCourseId,
          certificationCourseIdWithoutChallenge,
        ],
      });

      // then
      expect(challengeCalibrationsByCertificationCourseId).to.deep.equal(
        new Map([
          [
            firstCertificationCourseId,
            [
              domainBuilder.certification.evaluation.buildChallengeCalibration({
                id: 'challenge_id_1',
                discriminant: 1.1,
                difficulty: 1,
                certificationChallengeId: 1,
              }),
              domainBuilder.certification.evaluation.buildChallengeCalibration({
                id: 'challenge_id_2',
                discriminant: 1.2,
                difficulty: 1,
                certificationChallengeId: 2,
              }),
              domainBuilder.certification.evaluation.buildChallengeCalibration({
                id: 'challenge_id_3',
                discriminant: 1.2,
                difficulty: 1,
                certificationChallengeId: 3,
              }),
            ],
          ],
          [
            secondCertificationCourseId,
            [
              domainBuilder.certification.evaluation.buildChallengeCalibration({
                id: 'challenge_id_4',
                discriminant: 0.5,
                difficulty: 2,
                certificationChallengeId: 4,
              }),
            ],
          ],
        ]),
      );
    });
  });
});
