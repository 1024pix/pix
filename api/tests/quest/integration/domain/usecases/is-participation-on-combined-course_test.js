import { expect } from 'chai';

import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../../../src/quest/domain/constants.js';
import { usecases } from '../../../../../src/quest/domain/usecases/index.js';
import { databaseBuilder } from '../../../../tooling/databases.js';

describe('Quest | Integration | Application | Usecases | isParticipationOnCombinedCourse', function () {
  it('should return true when participation is in combined course', async function () {
    // given
    const { id: combinedCourseId } = databaseBuilder.factory.buildCombinedCourse();
    const { id: participationId } = databaseBuilder.factory.buildOrganizationLearnerParticipation({
      combinedCourseId,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
    });
    await databaseBuilder.commit();

    // when
    const authorized = await usecases.isParticipationOnCombinedCourse({ combinedCourseId, participationId });

    // then
    expect(authorized).true;
  });

  it('should return false when participation is not in combined course', async function () {
    // given
    const { id: combinedCourseId } = databaseBuilder.factory.buildCombinedCourse();
    const { id: participationId } = databaseBuilder.factory.buildOrganizationLearnerParticipation({
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
    });
    await databaseBuilder.commit();

    // when
    const authorized = await usecases.isParticipationOnCombinedCourse({ combinedCourseId, participationId });

    // then
    expect(authorized).false;
  });
});
