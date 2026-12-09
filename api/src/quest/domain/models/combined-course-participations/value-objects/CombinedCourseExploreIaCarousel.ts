import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../constants.js';
import type { OrganizationLearnerParticipation } from '../entities/OrganizationLearnerParticipation.ts';
import { CombinedCourseParticipationOverview } from './CombinedCourseParticipationOverview.ts';

type CombinedCourse = {
  id: number | null | undefined;
  code: string;
  organizationId: number;
  name: string;
  description: string | null | undefined;
  illustration: string;
  participations: OrganizationLearnerParticipation[];
  questId: number | undefined;
  blueprintId: number | null;
  deletedAt: Date | null;
  deletedBy: number | null;
  baseSurveyUrl: string | null;
  durationSpan: string | null;
};

type CombinedCourseExploreIaCarouselArgs = {
  shouldDisplayBanner: boolean;
  combinedCourses?: CombinedCourse[] | [];
  participations?: OrganizationLearnerParticipation[] | [];
  exploreIaCombinedCourseIds?: string[] | [];
};

type BuildCardArgs = {
  combinedCourses: CombinedCourse[];
  participations: OrganizationLearnerParticipation[];
  exploreIaCombinedCourseIds: string[];
};
export class CombinedCourseExploreIaCarousel {
  shouldDisplayBanner: boolean;
  cards?: CombinedCourseParticipationOverview[] | [];
  focusedCardIndex?: number;

  constructor({
    shouldDisplayBanner,
    combinedCourses = [],
    participations = [],
    exploreIaCombinedCourseIds = [],
  }: CombinedCourseExploreIaCarouselArgs) {
    this.shouldDisplayBanner = shouldDisplayBanner;
    if (this.shouldDisplayBanner) {
      this.cards = this.#buildCards({ combinedCourses, participations, exploreIaCombinedCourseIds });
    }
  }

  #buildCards({
    combinedCourses,
    participations,
    exploreIaCombinedCourseIds,
  }: BuildCardArgs): [] | CombinedCourseParticipationOverview[] {
    if (participations.length === 0 || combinedCourses.length === 0 || exploreIaCombinedCourseIds.length === 0) {
      return [];
    }

    const cardsInEnvOrder: CombinedCourseParticipationOverview[] = [];

    exploreIaCombinedCourseIds.forEach((exploreIaCombinedCourseId) => {
      const combinedCourse = combinedCourses?.find(
        (combinedCourse) => Number(combinedCourse.id) === Number(exploreIaCombinedCourseId),
      );

      if (!combinedCourse) {
        return;
      }

      const combinedCourseParticipationStatus = participations.find(
        (participation) => Number(participation.referenceId) === Number(exploreIaCombinedCourseId),
      )?.status;

      cardsInEnvOrder.push(
        new CombinedCourseParticipationOverview({
          status: combinedCourseParticipationStatus,
          title: combinedCourse.name,
          icon: combinedCourse.illustration,
          durationSpan: combinedCourse.durationSpan ? combinedCourse.durationSpan : '',
          code: combinedCourse.code,
          combinedCourseId: Number(exploreIaCombinedCourseId),
        }),
      );
    });

    const participationOrder = [
      ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
      ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
    ];

    const sortedCards: CombinedCourseParticipationOverview[] = [];

    participationOrder.forEach((participationStatus) => {
      const cardsForParticipationStatus = cardsInEnvOrder.filter((card) => card.status === participationStatus);

      cardsForParticipationStatus.forEach((card) => {
        card.index = sortedCards.length;
        sortedCards.push(card);
      });
    });

    if (sortedCards.length > 0) {
      this.#setFocusedCardIndex(sortedCards);
    }

    return sortedCards;
  }

  #setFocusedCardIndex(sortedCards: CombinedCourseParticipationOverview[]) {
    const completedParticipations = sortedCards.filter(
      (card) => card.status === ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
    );
    const startedParticipations = sortedCards.filter(
      (card) => card.status === ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
    );

    if (completedParticipations.length > 0) {
      this.focusedCardIndex = completedParticipations[completedParticipations.length - 1].index;
    } else {
      this.focusedCardIndex = startedParticipations[0].index;
    }
  }
}
