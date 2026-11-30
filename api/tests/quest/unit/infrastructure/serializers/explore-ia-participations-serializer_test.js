import { expect } from 'chai';

import { exploreIAParticipationsSerializer } from '../../../../../src/quest/infrastructure/serializers/explore-ia-participations-serializer.js';

describe('Quest | Unit | Infrastructure | Serializers | explore-ia-participation', function () {
  it('#serialize', async function () {
    // given
    const combinedCourseExploreIAParticipations = [{ hasExploreIAParticipation: true }];

    // when
    const serializedCombinedCourseParticipations = exploreIAParticipationsSerializer.serialize(
      combinedCourseExploreIAParticipations,
    );

    // then
    expect(serializedCombinedCourseParticipations).to.deep.equal({
      data: [
        {
          type: 'combined-course-explore-ia-participations',
          id: 'explore-ia',
          attributes: {
            'has-explore-ia-participation': true,
          },
        },
      ],
    });
  });
});
