import { expect } from 'chai';

import { fileName } from '../../../../../../src/certification/evaluation/infrastructure/repositories/certification-challenge-capacities-file-repository.ts';

describe('Unit | Certification | Evaluation | Infrastructure | Repository | certification-challenge-capacities-file', function () {
  describe('#fileName', function () {
    it('should name the file of a scoring in the folder of its day, from its certification course and time', function () {
      const scoredAt = new Date('2026-12-22T10:00:00Z');

      expect(fileName({ certificationCourseId: 123, scoredAt })).to.equal(
        `certification-challenge-capacities/scored_year=2026/scored_month=12/scored_day=22/123_${scoredAt.getTime()}.parquet`,
      );
    });

    it('should take the day of the scoring in Paris time', function () {
      const scoredAt = new Date('2026-12-31T23:30:00Z');

      expect(fileName({ certificationCourseId: 123, scoredAt })).to.equal(
        `certification-challenge-capacities/scored_year=2027/scored_month=01/scored_day=01/123_${scoredAt.getTime()}.parquet`,
      );
    });
  });
});
