// Serializer for Pix Admin

import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const serialize = function ({ organizationId, activeCredits }) {
  return new Serializer('organization-credits-statistics', {
    attributes: ['total', 'consumed', 'available'],
  }).serialize({
    id: `credits-statistics-${organizationId}`,
    total: activeCredits.total,
    consumed: activeCredits.consumed,
    available: activeCredits.available,
  });
};

export const organizationCreditsStatisticsSerializer = { serialize };
