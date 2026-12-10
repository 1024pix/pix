import { expect } from 'chai';

import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../../../../src/quest/domain/constants.js';
import type {
  OrganizationLearnerParticipation,
  OrganizationLearnerParticipationArgs,
} from '../../../../../../src/quest/domain/models/combined-course-participations/entities/OrganizationLearnerParticipation.ts';
import { CombinedCourseExploreIaCarousel } from '../../../../../../src/quest/domain/models/combined-course-participations/value-objects/CombinedCourseExploreIaCarousel.ts';
import { CombinedCourseParticipationOverview } from '../../../../../../src/quest/domain/models/combined-course-participations/value-objects/CombinedCourseParticipationOverview.ts';
import { domainBuilder as untypedDomainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

type CombinedCourse = NonNullable<
  ConstructorParameters<typeof CombinedCourseExploreIaCarousel>[0]['combinedCourses']
>[number];

const domainBuilder = untypedDomainBuilder as {
  buildCombinedCourse: (data?: { id?: number }) => CombinedCourse & { id: number };
  quest: {
    buildOrganizationLearnerParticipation: (
      data?: Partial<OrganizationLearnerParticipationArgs>,
    ) => OrganizationLearnerParticipation;
  };
};

describe('Quest | Unit | Domain | Models | CombinedCourseExploreIaCarousel', function () {
  describe('constructor', function () {
    it('should return an object with only shouldDisplayBanner if shouldDisplayBanner is false', function () {
      // given
      const args = { shouldDisplayBanner: false };

      // when
      const carousel = new CombinedCourseExploreIaCarousel(args);

      // then
      expect(carousel.shouldDisplayBanner).to.equal(false);
      expect(carousel.cards).to.equal(undefined);
      expect(carousel.focusedCardIndex).to.equal(undefined);
    });

    it('should return cards if shouldDisplayBanner is true', function () {
      // given
      const args = { shouldDisplayBanner: true };

      // when
      const carousel = new CombinedCourseExploreIaCarousel(args);

      // then
      expect(carousel.shouldDisplayBanner).to.equal(true);
      expect(carousel.cards).to.deep.equal([]);
      expect(carousel.focusedCardIndex).to.equal(undefined);
    });
  });

  describe('#buildCards', function () {
    it('should return empty cards if combined courses are empty', function () {
      // given
      const combinedCourse = domainBuilder.buildCombinedCourse();
      const participation = domainBuilder.quest.buildOrganizationLearnerParticipation({
        referenceId: String(combinedCourse.id),
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });

      const args = {
        shouldDisplayBanner: true,
        combinedCourses: [],
        participations: [participation],
        exploreIaCombinedCourseIds: [String(combinedCourse.id)],
      };

      // when
      const carousel = new CombinedCourseExploreIaCarousel(args);

      // then
      expect(carousel.shouldDisplayBanner).to.equal(true);
      expect(carousel.cards).to.deep.equal([]);
      expect(carousel.focusedCardIndex).to.equal(undefined);
    });

    it('should return empty cards if participations are empty', function () {
      // given
      const combinedCourse = domainBuilder.buildCombinedCourse();
      domainBuilder.quest.buildOrganizationLearnerParticipation({
        referenceId: String(combinedCourse.id),
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });

      const args = {
        shouldDisplayBanner: true,
        combinedCourses: [combinedCourse],
        participations: [],
        exploreIaCombinedCourseIds: [String(combinedCourse.id)],
      };

      // when
      const carousel = new CombinedCourseExploreIaCarousel(args);

      // then
      expect(carousel.shouldDisplayBanner).to.equal(true);
      expect(carousel.cards).to.deep.equal([]);
      expect(carousel.focusedCardIndex).to.equal(undefined);
    });

    it('should return empty cards if exploreIaCombinedCourseIds are empty', function () {
      // given
      const combinedCourse = domainBuilder.buildCombinedCourse();
      const participation = domainBuilder.quest.buildOrganizationLearnerParticipation({
        referenceId: String(combinedCourse.id),
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });

      const args = {
        shouldDisplayBanner: true,
        combinedCourses: [combinedCourse],
        participations: [participation],
        exploreIaCombinedCourseIds: [],
      };

      // when
      const carousel = new CombinedCourseExploreIaCarousel(args);

      // then
      expect(carousel.shouldDisplayBanner).to.equal(true);
      expect(carousel.cards).to.deep.equal([]);
      expect(carousel.focusedCardIndex).to.equal(undefined);
    });

    it('should return empty card for a participation if the combined course cannot be found', function () {
      // given
      const combinedCourse1 = domainBuilder.buildCombinedCourse({ id: 1 });
      const combinedCourse2 = domainBuilder.buildCombinedCourse({ id: 2 });

      const participation1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
        referenceId: String(combinedCourse1.id),
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });
      const participation2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
        referenceId: String(combinedCourse2.id),
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });

      const args = {
        shouldDisplayBanner: true,
        combinedCourses: [combinedCourse1, combinedCourse2],
        participations: [participation1, participation2],
        exploreIaCombinedCourseIds: [String(combinedCourse2.id)],
      };

      // when
      const carousel = new CombinedCourseExploreIaCarousel(args);

      // then
      // should only return a card for participation2, which has an exlporeIA combined course
      expect(carousel.cards?.length).to.equal(1);
      expect(carousel.cards?.[0].combinedCourseId).to.deep.equal(combinedCourse2.id);
    });

    describe('cards content and order', function () {
      it('should return card with correct content', function () {
        // given
        const combinedCourse = domainBuilder.buildCombinedCourse();
        const participation = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });

        const args = {
          shouldDisplayBanner: true,
          combinedCourses: [combinedCourse],
          participations: [participation],
          exploreIaCombinedCourseIds: [String(combinedCourse.id)],
        };

        // when
        const carousel = new CombinedCourseExploreIaCarousel(args);

        // then
        const expectedCard = new CombinedCourseParticipationOverview({
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
          title: combinedCourse.name,
          icon: combinedCourse.illustration,
          durationSpan: '',
          code: combinedCourse.code,
          index: 0,
          combinedCourseId: combinedCourse.id,
        });

        expect(carousel.shouldDisplayBanner).to.equal(true);
        expect(carousel.cards).to.deep.equal([expectedCard]);
        expect(carousel.focusedCardIndex).to.equal(0);
      });

      it('should return cards in the order of the ids in the config', function () {
        // given
        const combinedCourse1 = domainBuilder.buildCombinedCourse({ id: 1 });
        const combinedCourse2 = domainBuilder.buildCombinedCourse({ id: 2 });
        const combinedCourse3 = domainBuilder.buildCombinedCourse({ id: 3 });

        const participation1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse1.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participation2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse2.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participation3 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse3.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });

        const args = {
          shouldDisplayBanner: true,
          combinedCourses: [combinedCourse1, combinedCourse2, combinedCourse3],
          participations: [participation1, participation2, participation3],
          exploreIaCombinedCourseIds: [
            String(combinedCourse2.id),
            String(combinedCourse3.id),
            String(combinedCourse1.id),
          ],
        };

        // when
        const carousel = new CombinedCourseExploreIaCarousel(args);

        // then
        expect(carousel.cards?.[0].combinedCourseId).to.equal(combinedCourse2.id);
        expect(carousel.cards?.[2].combinedCourseId).to.equal(combinedCourse1.id);
        expect(carousel.cards?.[1].combinedCourseId).to.equal(combinedCourse3.id);
      });

      it('should order cards by participation status', function () {
        // given
        const combinedCourse1 = domainBuilder.buildCombinedCourse({ id: 1 });
        const combinedCourse2 = domainBuilder.buildCombinedCourse({ id: 2 });
        const combinedCourse3 = domainBuilder.buildCombinedCourse({ id: 3 });
        const combinedCourse4 = domainBuilder.buildCombinedCourse({ id: 4 });
        const combinedCourse5 = domainBuilder.buildCombinedCourse({ id: 5 });
        const combinedCourse6 = domainBuilder.buildCombinedCourse({ id: 6 });

        const participationStarted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse2.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participationStarted2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse1.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participationNotStarted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse4.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        });
        const participationNotStarted2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse3.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        });
        const participationCompleted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse6.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        });
        const participationCompleted2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse5.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        });

        const args = {
          shouldDisplayBanner: true,
          combinedCourses: [
            combinedCourse1,
            combinedCourse2,
            combinedCourse3,
            combinedCourse4,
            combinedCourse5,
            combinedCourse6,
          ],
          participations: [
            participationStarted1,
            participationStarted2,
            participationNotStarted1,
            participationNotStarted2,
            participationCompleted1,
            participationCompleted2,
          ],
          exploreIaCombinedCourseIds: [
            String(combinedCourse1.id),
            String(combinedCourse2.id),
            String(combinedCourse3.id),
            String(combinedCourse4.id),
            String(combinedCourse5.id),
            String(combinedCourse6.id),
          ],
        };

        // when
        const carousel = new CombinedCourseExploreIaCarousel(args);

        // then
        // completed participations
        expect(carousel.cards?.[0].combinedCourseId).to.equal(combinedCourse5.id);
        expect(carousel.cards?.[1].combinedCourseId).to.equal(combinedCourse6.id);
        // started participations
        expect(carousel.cards?.[2].combinedCourseId).to.equal(combinedCourse1.id);
        expect(carousel.cards?.[3].combinedCourseId).to.equal(combinedCourse2.id);
        // not started participations
        expect(carousel.cards?.[4].combinedCourseId).to.equal(combinedCourse3.id);
        expect(carousel.cards?.[5].combinedCourseId).to.equal(combinedCourse4.id);
      });
    });

    describe('focusedCardIndex', function () {
      it('should set focused index to first course with started participation', function () {
        // given
        const combinedCourse1 = domainBuilder.buildCombinedCourse({ id: 1 });
        const combinedCourse2 = domainBuilder.buildCombinedCourse({ id: 2 });
        const combinedCourse3 = domainBuilder.buildCombinedCourse({ id: 3 });
        const combinedCourse4 = domainBuilder.buildCombinedCourse({ id: 4 });
        const combinedCourse5 = domainBuilder.buildCombinedCourse({ id: 5 });

        const participationStarted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse1.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participationStarted2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse2.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participationStarted3 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse3.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        });
        const participationNotStarted = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse4.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        });
        const participationCompleted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse5.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        });

        const args = {
          shouldDisplayBanner: true,
          combinedCourses: [combinedCourse1, combinedCourse2, combinedCourse3, combinedCourse4, combinedCourse5],
          participations: [
            participationStarted1,
            participationStarted2,
            participationStarted3,
            participationNotStarted,
            participationCompleted1,
          ],
          exploreIaCombinedCourseIds: [
            String(combinedCourse4.id),
            String(combinedCourse1.id),
            String(combinedCourse2.id),
            String(combinedCourse3.id),
            String(combinedCourse5.id),
          ],
        };

        // when
        const carousel = new CombinedCourseExploreIaCarousel(args);

        // then
        expect(carousel.focusedCardIndex).to.equal(carousel.cards?.[1].index);
      });

      it('should set focus to first course with not started participation if no other is started', function () {
        // given
        const combinedCourse1 = domainBuilder.buildCombinedCourse({ id: 1 });
        const combinedCourse2 = domainBuilder.buildCombinedCourse({ id: 2 });
        const combinedCourse3 = domainBuilder.buildCombinedCourse({ id: 3 });
        const combinedCourse4 = domainBuilder.buildCombinedCourse({ id: 4 });

        const participationNotStarted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse1.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        });
        const participationNotStarted2 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse2.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        });
        const participationNotStarted3 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse3.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
        });
        const participationCompleted1 = domainBuilder.quest.buildOrganizationLearnerParticipation({
          referenceId: String(combinedCourse4.id),
          status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        });

        const args = {
          shouldDisplayBanner: true,
          combinedCourses: [combinedCourse1, combinedCourse2, combinedCourse3, combinedCourse4],
          participations: [
            participationNotStarted1,
            participationNotStarted2,
            participationNotStarted3,
            participationCompleted1,
          ],
          exploreIaCombinedCourseIds: [
            String(combinedCourse4.id),
            String(combinedCourse1.id),
            String(combinedCourse2.id),
            String(combinedCourse3.id),
          ],
        };

        // when
        const carousel = new CombinedCourseExploreIaCarousel(args);

        // then
        expect(carousel.focusedCardIndex).to.equal(carousel.cards?.[1].index);
      });
    });
  });
});
