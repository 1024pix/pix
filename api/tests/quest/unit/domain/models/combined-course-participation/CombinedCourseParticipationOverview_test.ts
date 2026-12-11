import { expect } from 'chai';

import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../../../../src/quest/domain/constants.js';
import { CombinedCourseParticipationOverview } from '../../../../../../src/quest/domain/models/combined-course-participations/value-objects/CombinedCourseParticipationOverview.ts';

describe('Quest | Unit | Domain | Models | CombinedCourseParticipationOverview', function () {
  describe('constructor', function () {
    it('should return an object with given properties', function () {
      // given
      const args = {
        index: 1,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        title: 'Title',
        icon: 'icon_url',
        durationSpan: 'plop',
        code: 'CODE',
        combinedCourseId: 123,
      };

      // when
      const overview = new CombinedCourseParticipationOverview(args);

      // then
      expect(overview).deep.equal(args);
    });

    it('should use default status if not provided', function () {
      // given
      const args = {
        index: 1,
        title: 'Title',
        icon: 'icon_url',
        durationSpan: 'plop',
        code: 'CODE',
        combinedCourseId: 123,
      };

      // when
      const overview = new CombinedCourseParticipationOverview(args);

      // then
      expect(overview.status).to.equal(ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED);
    });
  });
});
