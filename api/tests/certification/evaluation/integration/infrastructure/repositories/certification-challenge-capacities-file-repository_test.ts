import { expect } from 'chai';

import { config } from '../../../../../../config/config.js';
import { ExportCertificationChallengeCapacitiesJob } from '../../../../../../src/certification/evaluation/domain/models/ExportCertificationChallengeCapacitiesJob.ts';
import { save } from '../../../../../../src/certification/evaluation/infrastructure/repositories/certification-challenge-capacities-file-repository.ts';
import { prepareTestBucket } from '../../../../../tooling/storage/s3-test-bucket.js';

describe('Integration | Certification | Evaluation | Infrastructure | Repository | certification-challenge-capacities-file', function () {
  let bucket: { keys: () => Promise<string[]>; readParquet: (key: string) => Promise<object[]> };

  beforeEach(async function () {
    bucket = await prepareTestBucket(
      config.certificationChallengeCapacitiesExport.storage.client as Parameters<typeof prepareTestBucket>[0],
    );
  });

  describe('#save', function () {
    it('should write the capacities of the scoring as a parquet file', async function () {
      // given
      const scoredAt = new Date('2026-12-22T10:00:00Z');
      const scoring = new ExportCertificationChallengeCapacitiesJob({
        certificationCourseId: 123,
        scoredAt,
        capacities: [
          { certificationChallengeId: 11, answerId: 21, capacity: 0.5 },
          { certificationChallengeId: 12, answerId: null, capacity: -1.25 },
        ],
      });

      // when
      await save(scoring);

      // then
      const key = `certification-challenge-capacities/scored_year=2026/scored_month=12/scored_day=22/123_${scoredAt.getTime()}.parquet`;
      expect(await bucket.keys()).to.deep.equal([key]);
      expect(await bucket.readParquet(key)).to.deep.equal([
        { certificationCourseId: 123, certificationChallengeId: 11, answerId: 21n, capacity: 0.5, scoredAt },
        { certificationCourseId: 123, certificationChallengeId: 12, answerId: null, capacity: -1.25, scoredAt },
      ]);
    });

    it('should replace the file when the same scoring is written again', async function () {
      // given
      const scoredAt = new Date('2026-12-22T10:00:00Z');
      const firstTry = new ExportCertificationChallengeCapacitiesJob({
        certificationCourseId: 123,
        scoredAt,
        capacities: [{ certificationChallengeId: 11, answerId: 21, capacity: 0.5 }],
      });
      await save(firstTry);

      // when
      await save(firstTry);

      // then
      const keys = await bucket.keys();
      expect(keys).to.have.lengthOf(1);
      expect(await bucket.readParquet(keys[0])).to.have.lengthOf(1);
    });
  });
});
