import { expect } from 'chai';

import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../../../src/quest/domain/constants.js';
import { CombinedCourseExploreIaCarousel } from '../../../../../src/quest/domain/models/combined-course-participations/value-objects/CombinedCourseExploreIaCarousel.ts';
import { usecases } from '../../../../../src/quest/domain/usecases/index.js';
import { databaseBuilder } from '../../../../tooling/databases.js';

describe('Quest | Integration | Domain | Usecases | findExploreIaBannerForUser', function () {
  let user;

  beforeEach(async function () {
    user = databaseBuilder.factory.buildUser();
  });

  describe('missing or invalid ExploreIA ids list', function () {
    it('should not return a banner to display if ExploreIA ids list is not defined', async function () {
      // given
      const combinedCourseIdsExploreIA = undefined;

      //when
      const result = await usecases.findExploreIaBannerForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
      });

      // then
      expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
      expect(result.shouldDisplayBanner).to.equal(false);
      expect(result.cards).to.be.undefined;
    });

    it('should not return a banner to display if ExploreIA ids list is not an array', async function () {
      // given
      const combinedCourseIdsExploreIA = '123,456';

      //when
      const result = await usecases.findExploreIaBannerForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
      });

      // then
      expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
      expect(result.shouldDisplayBanner).to.equal(false);
      expect(result.cards).to.be.undefined;
    });

    it('should not return a banner to display if ExploreIA ids list is empty', async function () {
      // given
      const combinedCourseIdsExploreIA = [];

      //when
      const result = await usecases.findExploreIaBannerForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
      });

      // then
      expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
      expect(result.shouldDisplayBanner).to.equal(false);
      expect(result.cards).to.be.undefined;
    });
  });

  it('should not return a banner to display if the user is not a learner of the ExploreIA organization', async function () {
    // given
    const exploreIAOrganization = databaseBuilder.factory.buildOrganization();
    const notExploreIAOrganization = databaseBuilder.factory.buildOrganization();

    const combinedCourseExploreIA = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
    const learner = databaseBuilder.factory.buildOrganizationLearner({
      userId: user.id,
      organizationId: notExploreIAOrganization.id,
    });
    databaseBuilder.factory.buildOrganizationLearnerParticipation({
      organizationLearnerId: learner.id,
      combinedCourseId: combinedCourseExploreIA.id,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
    });
    await databaseBuilder.commit();

    const combinedCourseIdsExploreIA = [combinedCourseExploreIA.id];

    //when
    const result = await usecases.findExploreIaBannerForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
      exploreIAOrganizationId: exploreIAOrganization.id,
    });

    // then
    expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
    expect(result.shouldDisplayBanner).to.equal(false);
    expect(result.cards).to.be.undefined;
  });

  it('should not return a banner to display if user has no participation for ExploreIA combined courses', async function () {
    // given
    const exploreIAOrganization = databaseBuilder.factory.buildOrganization();

    const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
    const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
    const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });
    const combinedCourseNotExploreIA = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE4' });

    const combinedCourseIdsExploreIA = [
      combinedCourseExploreIA1.id,
      combinedCourseExploreIA2.id,
      combinedCourseExploreIA3.id,
    ];

    const learner = databaseBuilder.factory.buildOrganizationLearner({
      userId: user.id,
      organizationId: exploreIAOrganization.id,
    });
    databaseBuilder.factory.buildOrganizationLearnerParticipation({
      organizationLearnerId: learner.id,
      combinedCourseId: combinedCourseNotExploreIA.id,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
    });
    await databaseBuilder.commit();

    //when
    const result = await usecases.findExploreIaBannerForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
      exploreIAOrganizationId: exploreIAOrganization.id,
    });

    // then
    expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
    expect(result.shouldDisplayBanner).to.equal(false);
    expect(result.cards).to.be.undefined;
  });

  it('should return a banner with cards to display if user is missing a participation for an ExploreIA combined course', async function () {
    // given
    const exploreIAOrganization = databaseBuilder.factory.buildOrganization();

    const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
    const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
    const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });

    const combinedCourseIdsExploreIA = [
      combinedCourseExploreIA1.id,
      combinedCourseExploreIA2.id,
      combinedCourseExploreIA3.id,
    ];

    const learner = databaseBuilder.factory.buildOrganizationLearner({
      userId: user.id,
      organizationId: exploreIAOrganization.id,
    });
    databaseBuilder.factory.buildOrganizationLearnerParticipation({
      organizationLearnerId: learner.id,
      combinedCourseId: combinedCourseExploreIA1.id,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
    });
    databaseBuilder.factory.buildOrganizationLearnerParticipation({
      organizationLearnerId: learner.id,
      combinedCourseId: combinedCourseExploreIA2.id,
      type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
    });
    await databaseBuilder.commit();

    //when
    const result = await usecases.findExploreIaBannerForUser({
      userId: user.id,
      combinedCourseIdsExploreIA,
      exploreIAOrganizationId: exploreIAOrganization.id,
    });

    // then
    expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
    expect(result.shouldDisplayBanner).to.equal(true);
  });

  describe('if user has a participation for each ExploreIA combined course', function () {
    let learner, exploreIAOrganization;

    beforeEach(async function () {
      exploreIAOrganization = databaseBuilder.factory.buildOrganization();
      learner = databaseBuilder.factory.buildOrganizationLearner({
        userId: user.id,
        organizationId: exploreIAOrganization.id,
      });
    });

    it('should not return a banner to display if all participations are completed', async function () {
      // given
      const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
      const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
      const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });

      const combinedCourseIdsExploreIA = [
        combinedCourseExploreIA1.id,
        combinedCourseExploreIA2.id,
        combinedCourseExploreIA3.id,
      ];

      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA1.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA2.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA3.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
      });
      await databaseBuilder.commit();

      //when
      const result = await usecases.findExploreIaBannerForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
        exploreIAOrganizationId: exploreIAOrganization.id,
      });

      // then
      expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
      expect(result.shouldDisplayBanner).to.equal(false);
      expect(result.cards).to.be.undefined;
    });

    it('should return a banner with cards to display if at least one participation is not completed', async function () {
      // given
      const combinedCourseExploreIA1 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE1' });
      const combinedCourseExploreIA2 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE2' });
      const combinedCourseExploreIA3 = databaseBuilder.factory.buildCombinedCourse({ code: 'CODE3' });

      const combinedCourseIdsExploreIA = [
        combinedCourseExploreIA1.id,
        combinedCourseExploreIA2.id,
        combinedCourseExploreIA3.id,
      ];
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA1.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA2.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId: learner.id,
        combinedCourseId: combinedCourseExploreIA3.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
      });
      await databaseBuilder.commit();

      //when
      const result = await usecases.findExploreIaBannerForUser({
        userId: user.id,
        combinedCourseIdsExploreIA,
        exploreIAOrganizationId: exploreIAOrganization.id,
      });

      // then
      expect(result).to.be.instanceof(CombinedCourseExploreIaCarousel);
      expect(result.shouldDisplayBanner).to.equal(true);
    });
  });
});
