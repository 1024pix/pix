import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const serialize = function (combinedCourseExploreIaCarousel) {
  return new Serializer('explore-ia-combined-course-participation-overviews', {
    attributes: ['shouldDisplayBanner', 'cards', 'focusedCardIndex'],
    transform: (combinedCourseExploreIaCarousel) => ({
      ...combinedCourseExploreIaCarousel,
      id: 'explore-ia',
    }),
  }).serialize(combinedCourseExploreIaCarousel);
};

export const exploreIAParticipationsSerializer = { serialize };
