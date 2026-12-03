import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const serialize = function (combinedCourseParticipationsForExploreIA) {
  return new Serializer('combined-course-explore-ia-participations', {
    attributes: ['hasExploreIAParticipation'],
    transform: (combinedCourseParticipationForExploreIA) => ({
      ...combinedCourseParticipationForExploreIA,
      id: 'explore-ia',
    }),
  }).serialize(combinedCourseParticipationsForExploreIA);
};

export const exploreIAParticipationsSerializer = { serialize };
