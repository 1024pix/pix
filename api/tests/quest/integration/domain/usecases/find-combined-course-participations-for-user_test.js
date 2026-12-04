import { expect } from 'chai';

import {
  OrganizationLearnerParticipation,
  OrganizationLearnerParticipationStatuses,
  OrganizationLearnerParticipationTypes,
} from '../../../../../src/quest/domain/models/combined-course-participations/entities/OrganizationLearnerParticipation.js';
import { usecases } from '../../../../../src/quest/domain/usecases/index.js';
import { databaseBuilder } from '../../../../tooling/databases.js';

describe('Quest | Integration | Domain | Usecases | findCombinedCourseParticipationsForUser', function () {
  let user;

  beforeEach(async function () {
    user = databaseBuilder.factory.buildUser();
  });

  it('should return an empty array if ExploreIA ids list is not defined', async function () {
    // given
    const combinedCourseIdsExploreIA = undefined;

    //when
    const result = await usecases.findCombinedCourseParticipationsForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
    });

    // then
    expect(result).to.deep.equal([]);
  });

  it('should return an empty array if ExploreIA ids list has incorrect format', async function () {
    // given
    const combinedCourseIdsExploreIA = Symbol('string');

    //when
    const result = await usecases.findCombinedCourseParticipationsForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
    });

    // then
    expect(result).to.deep.equal([]);
  });

  it('should return an empty array if ExploreIA ids list is empty', async function () {
    // given
    const combinedCourseIdsExploreIA = '';

    //when
    const result = await usecases.findCombinedCourseParticipationsForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
    });

    // then
    expect(result).to.deep.equal([]);
  });

  it('should return an empty array if user has no participation for ExploreIA combined courses', async function () {
    // given
    const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
    const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
    const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });
    const combinedCourseNotExploreIA = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE4' });

    const combinedCourseIdsExploreIA = [
      combinedCourseExploreIA1.id,
      combinedCourseExploreIA2.id,
      combinedCourseExploreIA3.id,
    ].join();

    const learner = databaseBuilder.factory.buildOrganizationLearner({
      userId: user.id,
    });
    databaseBuilder.factory.buildOrganizationLearnerParticipation({
      organizationLearnerId: learner.id,
      combinedCourseId: combinedCourseNotExploreIA.id,
      type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
      status: OrganizationLearnerParticipationStatuses.STARTED,
    });
    await databaseBuilder.commit();

    //when
    const result = await usecases.findCombinedCourseParticipationsForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
    });

    // then
    expect(result).to.deep.equal([]);
  });

  describe('if user has at least one participation for one ExploreIA combined course', function () {
    it('should return an array if all participations are completed', async function () {
      // given
      const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
      const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
      const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });

      const combinedCourseIdsExploreIA = [
        combinedCourseExploreIA1.id,
        combinedCourseExploreIA2.id,
        combinedCourseExploreIA3.id,
      ].join();

      const learner = databaseBuilder.factory.buildOrganizationLearner({
        userId: user.id,
      });

      const completedParticipation1 = databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA1.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.COMPLETED,
      });
      const completedParticipation2 = databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA2.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.COMPLETED,
      });
      const completedParticipation3 = databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA3.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.COMPLETED,
      });
      await databaseBuilder.commit();

      //when
      const result = await usecases.findCombinedCourseParticipationsForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
      });

      // then
      expect(result.length).to.equal(3);
      expect(result).to.deep.equal([
        new OrganizationLearnerParticipation({
          status: completedParticipation1.status,
          referenceId: completedParticipation1.referenceId,
        }),
        new OrganizationLearnerParticipation({
          status: completedParticipation2.status,
          referenceId: completedParticipation2.referenceId,
        }),
        new OrganizationLearnerParticipation({
          status: completedParticipation3.status,
          referenceId: completedParticipation3.referenceId,
        }),
      ]);
    });

    it('should return a list of participations ordered by statuses when they exist for these referenceIds', async function () {
      // given
      const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
      const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
      const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });

      const combinedCourseIdsExploreIA = [
        combinedCourseExploreIA1.id,
        combinedCourseExploreIA2.id,
        combinedCourseExploreIA3.id,
      ].join();

      const learner = databaseBuilder.factory.buildOrganizationLearner({
        userId: user.id,
      });
      const completedParticipation1 = databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA1.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.COMPLETED,
      });
      const startedParticipation = databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA2.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.STARTED,
      });
      const completedParticipation2 = databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA3.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.COMPLETED,
      });

      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        type: OrganizationLearnerParticipationTypes.COMBINED_COURSE,
        status: OrganizationLearnerParticipationStatuses.COMPLETED,
      });
      await databaseBuilder.commit();

      //when
      const result = await usecases.findCombinedCourseParticipationsForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
      });

      // then
      expect(result.length).to.equal(3);
      expect(result).to.deep.equal([
        new OrganizationLearnerParticipation({
          status: completedParticipation1.status,
          referenceId: completedParticipation1.referenceId,
        }),
        new OrganizationLearnerParticipation({
          status: completedParticipation2.status,
          referenceId: completedParticipation2.referenceId,
        }),
        new OrganizationLearnerParticipation({
          status: startedParticipation.status,
          referenceId: startedParticipation.referenceId,
        }),
      ]);
    });
  });
});
