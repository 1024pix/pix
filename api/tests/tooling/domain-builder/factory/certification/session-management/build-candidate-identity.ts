import {
  CandidateIdentity,
  type CandidateIdentityProps,
} from '../../../../../../src/certification/session-management/domain/models/CandidateIdentity.ts';

export function buildCandidateIdentity({
  certificationCourseId = 123,
  firstName = 'Buffy',
  lastName = 'Summers',
  birthdate = '1981-01-19',
  sex = 'F',
  birthplace = 'PARIS 10',
  birthCountry = 'FRANCE',
  birthPostalCode = '75010',
  birthINSEECode = null,
}: Partial<CandidateIdentityProps> = {}): CandidateIdentity {
  return new CandidateIdentity({
    certificationCourseId,
    firstName,
    lastName,
    birthdate,
    sex,
    birthplace,
    birthCountry,
    birthPostalCode,
    birthINSEECode,
  });
}
