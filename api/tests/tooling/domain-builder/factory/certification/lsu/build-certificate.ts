import {
  Certificate,
  type CertificateProps,
} from '../../../../../../src/certification/lsu/domain/read-models/Certificate.ts';

export function buildCertificate({
  id = 123,
  firstName = 'Anne',
  middleName = 'Sophie',
  thirdName = 'Marie',
  lastName = 'Martin',
  birthdate = '2010-05-21',
  nationalStudentId = '123456789AB',
  status = 'validated',
  pixScore = 345,
  verificationCode = 'P-ABCDEFGH',
  date = new Date('2026-01-01'),
  deliveredAt = new Date('2026-02-01'),
  certificationCenter = 'Collège des Lilas',
  competenceResults = [{ competenceId: '1.1', level: 4 }],
}: Partial<CertificateProps> = {}) {
  return new Certificate({
    id,
    firstName,
    middleName,
    thirdName,
    lastName,
    birthdate,
    nationalStudentId,
    status,
    pixScore,
    verificationCode,
    date,
    deliveredAt,
    certificationCenter,
    competenceResults,
  });
}
