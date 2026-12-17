import {
  CertificationResult,
  type CertificationResultProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationResult.ts';

export function buildCertificationResult({
  certificationCourseId = 123,
  firstName = 'Anne',
  middleName = 'Sophie',
  thirdName = 'Marie',
  lastName = 'Martin',
  birthdate = '2010-05-21',
  nationalStudentId = '123456789AB',
  status = 'validated',
  pixScore = 345,
  verificationCode = 'P-ABCDEFGH',
  startedAt = new Date('2026-01-01'),
  deliveredAt = new Date('2026-02-01'),
  certificationCenter = 'Collège des Lilas',
  competenceLevels = [{ competenceId: 'recCompetence11', level: 4 }],
}: Partial<CertificationResultProps> = {}) {
  return new CertificationResult({
    certificationCourseId,
    firstName,
    middleName,
    thirdName,
    lastName,
    birthdate,
    nationalStudentId,
    status,
    pixScore,
    verificationCode,
    startedAt,
    deliveredAt,
    certificationCenter,
    competenceLevels,
  });
}
