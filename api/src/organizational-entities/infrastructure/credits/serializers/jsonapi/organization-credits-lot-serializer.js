// Serializer for Pix Orga

import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer } = jsonapiSerializer;

const serialize = function (creditsLots) {
  return new Serializer('organization-credits-lot', {
    transform: (creditsLot) => ({
      id: creditsLot.id,
      count: creditsLot.count,
      consumedCount: creditsLot.consumedCount,
      availableCount: creditsLot.availableCount,
      activationDate: creditsLot.activationDate,
      expirationDate: creditsLot.expirationDate,
      reference: creditsLot.reference,
      status: creditsLot.status,
      consumptions: creditsLot.consumptions.map((consumption) => ({
        organizationLearnerId: consumption.organizationLearnerId,
        firstName: consumption.firstName,
        lastName: consumption.lastName,
        consumedAt: consumption.consumedAt,
      })),
    }),
    attributes: [
      'count',
      'consumedCount',
      'availableCount',
      'activationDate',
      'expirationDate',
      'reference',
      'status',
      'consumptions',
    ],
    consumptions: {
      attributes: ['organizationLearnerId', 'firstName', 'lastName', 'consumedAt'],
    },
  }).serialize(creditsLots);
};

export const organizationCreditsLotSerializer = { serialize };
