import { CleaCertifiedCandidate } from '../../../../../../src/certification/results/domain/read-models/CleaCertifiedCandidate.ts';

export function buildCleaCertifiedCandidate({
  firstName = 'Gandhi',
  lastName = 'Matmatah',
  resultRecipientEmail = 'matmatahGdu75@dhi.fr',
  birthplace = 'Perpignan',
  birthdate = '1985-01-20',
  sex = 'F',
  birthPostalCode = '75005',
  birthINSEECode = '75112',
  birthCountry = 'FRANCE',
  startedAt = new Date('2020-02-01'),
}: Partial<ConstructorParameters<typeof CleaCertifiedCandidate>[0]> = {}) {
  return new CleaCertifiedCandidate({
    firstName,
    lastName,
    resultRecipientEmail,
    birthdate,
    birthplace,
    birthPostalCode,
    birthINSEECode,
    birthCountry,
    sex,
    startedAt,
  });
}
