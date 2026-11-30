import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const serialize = function (combinedCourseParticipationForExploreIA) {
  return new Serializer('combined-course-explore-ia-participations', {
    attributes: ['hasExploreIAParticipation'],
    transform: (combinedCourseParticipationForExploreIA) => ({
      ...combinedCourseParticipationForExploreIA,
      id: 'explore-ia',
    }),
  }).serialize(combinedCourseParticipationForExploreIA);
};

export const exploreIAParticipationsSerializer = { serialize };
