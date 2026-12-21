import jsonapiSerializer from 'jsonapi-serializer';

import { Candidate } from '../../domain/models/Candidate.js';

const { Deserializer, Serializer } = jsonapiSerializer;

async function deserialize(json) {
  const deserializer = new Deserializer({ keyForAttribute: 'camelCase' });
  const deserializedCandidate = await deserializer.deserialize(json);
  deserializedCandidate.birthINSEECode = deserializedCandidate.birthInseeCode;

  return new Candidate({
    ...deserializedCandidate,
    id: deserializedCandidate?.id ? parseInt(deserializedCandidate?.id) : null,
    firstName: deserializedCandidate.firstName.trim(),
    lastName: deserializedCandidate.lastName.trim(),
    subscription: _resolveSubscription(deserializedCandidate, json),
  });
}

function _resolveSubscription(deserializedCandidate, json) {
  if (deserializedCandidate.subscription) {
    return deserializedCandidate.subscription;
  }
  const subscriptions = json?.data?.attributes?.subscriptions;
  const complementary = subscriptions.find((s) => s.type === 'COMPLEMENTARY');
  return complementary?.complementaryCertificationKey ?? 'CORE';
}

function serializeForParticipation(candidate) {
  return new Serializer('certification-candidate', {
    attributes: [
      'firstName',
      'lastName',
      'birthdate',
      'sessionId',
      'hasSeenCertificationInstructions',
      'subscription',
      'hasStartedTest',
      'doubleCertificationEligibility',
    ],
  }).serialize(candidate);
}

function serializeId(candidateId) {
  return new Serializer('certification-candidate', {}).serialize({ id: candidateId });
}

function serialize(candidates) {
  return new Serializer('certification-candidate', {
    attributes: [
      'firstName',
      'lastName',
      'birthdate',
      'birthProvinceCode',
      'birthCity',
      'birthCountry',
      'resultRecipientEmail',
      'externalId',
      'extraTimePercentage',
      'isLinked',
      'organizationLearnerId',
      'sex',
      'birthINSEECode',
      'birthPostalCode',
      'complementaryCertification',
      'subscription',
      'billingMode',
      'prepaymentCode',
      'hasSeenCertificationInstructions',
      'accessibilityAdjustmentNeeded',
      'hasStartedTest',
      'canBeUpdated',
      'canBeDeleted',
    ],
  }).serialize(candidates);
}

function serializeForSession(candidates) {
  return new Serializer('certification-candidate', {
    attributes: ['firstName', 'lastName', 'birthdate', 'subscription'],
  }).serialize(candidates);
}

export const candidateSerializer = {
  deserialize,
  serializeForParticipation,
  serializeId,
  serialize,
  serializeForSession,
};
