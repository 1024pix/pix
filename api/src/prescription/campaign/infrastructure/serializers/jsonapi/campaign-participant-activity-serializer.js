import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const serialize = function ({ campaignParticipantsActivities, pagination, customFilters = [] }) {
  return new Serializer('campaign-participant-activity', {
    id: 'organizationLearnerId',
    attributes: [
      'firstName',
      'lastName',
      'participantExternalId',
      'status',
      'lastCampaignParticipationId',
      'participationCount',
    ],
    meta: { ...pagination, customFilters },
  }).serialize(campaignParticipantsActivities);
};

export const campaignParticipantActivitySerializer = { serialize };
