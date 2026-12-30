import jsonapiSerializer from 'jsonapi-serializer';

const { Serializer, Deserializer } = jsonapiSerializer;

import { WrongDateFormatError } from '../../../../shared/domain/errors.js';
import { isValidDate } from '../../../../shared/infrastructure/utils/date-utils.ts';

/**
 * @param {import('../../domain/models/CandidateIdentity.ts').CandidateIdentity} candidateIdentity
 */
export function serializeFromCandidateIdentity(candidateIdentity) {
  return new Serializer('certifications', {
    transform: ({ certificationCourseId, ...identity }) => ({ id: certificationCourseId, ...identity }),
    attributes: [
      'firstName',
      'lastName',
      'birthplace',
      'birthdate',
      'sex',
      'birthINSEECode',
      'birthPostalCode',
      'birthCountry',
    ],
  }).serialize(candidateIdentity);
}

export async function deserializeCertificationCandidateModificationCommand(json, certificationCourseId, userId) {
  const deserializer = new Deserializer({ keyForAttribute: 'camelCase' });
  const deserializedRawCommand = await deserializer.deserialize(json);
  if (deserializedRawCommand.birthdate) {
    if (!isValidDate(deserializedRawCommand.birthdate, 'YYYY-MM-DD')) {
      throw new WrongDateFormatError();
    }
  }
  return {
    firstName: deserializedRawCommand.firstName,
    lastName: deserializedRawCommand.lastName,
    birthplace: deserializedRawCommand.birthplace,
    birthdate: deserializedRawCommand.birthdate,
    birthCountry: deserializedRawCommand.birthCountry,
    birthPostalCode: deserializedRawCommand.birthPostalCode,
    sex: deserializedRawCommand.sex,
    birthINSEECode: deserializedRawCommand.birthInseeCode,
    userId,
    certificationCourseId,
  };
}
