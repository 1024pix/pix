import { expect } from 'chai';

import {
  COMBINED_COURSE_DURATION_OPTIONS,
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
} from '../../../../../src/quest/domain/constants.js';
import { CombinedCourseParticipationOverview } from '../../../../../src/quest/domain/models/combined-course-participations/value-objects/CombinedCourseParticipationOverview.ts';
import { exploreIAParticipationsSerializer } from '../../../../../src/quest/infrastructure/serializers/explore-ia-participations-serializer.js';

describe('Quest | Unit | Infrastructure | Serializers | explore-ia-participation', function () {
  it('#serialize', async function () {
    // given
    const combinedCourseExploreIaCarousel = [
      {
        shouldDisplayBanner: true,
        cards: [
          new CombinedCourseParticipationOverview({
            index: 1,
            status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
            title: 'title',
            icon: 'icon',
            durationSpan: COMBINED_COURSE_DURATION_OPTIONS.VERY_LONG,
            code: 'code',
            combinedCourseId: 1,
          }),
          new CombinedCourseParticipationOverview({
            index: 2,
            status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
            title: 'title2',
            icon: 'icon2',
            durationSpan: COMBINED_COURSE_DURATION_OPTIONS.LONG,
            code: 'code2',
            combinedCourseId: 2,
          }),
        ],
        focusedCardIndex: 1,
      },
    ];

    // when
    const serializedCombinedCourseParticipations = exploreIAParticipationsSerializer.serialize(
      combinedCourseExploreIaCarousel,
    );

    // then
    expect(serializedCombinedCourseParticipations).to.deep.equal({
      data: [
        {
          type: 'explore-ia-combined-course-participation-overviews',
          id: 'explore-ia',
          attributes: {
            'should-display-banner': true,
            cards: [
              {
                index: 1,
                status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
                title: 'title',
                icon: 'icon',
                durationSpan: COMBINED_COURSE_DURATION_OPTIONS.VERY_LONG,
                code: 'code',
                combinedCourseId: 1,
              },
              {
                index: 2,
                status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
                title: 'title2',
                icon: 'icon2',
                durationSpan: COMBINED_COURSE_DURATION_OPTIONS.LONG,
                code: 'code2',
                combinedCourseId: 2,
              },
            ],
            'focused-card-index': 1,
          },
        },
      ],
    });
  });
});
