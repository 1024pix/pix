import { ACCESS_MODALITIES } from '../../../../../../src/certification/results/domain/constants.ts';
import { PendingCertificationResult } from '../../../../../../src/certification/results/domain/models/PendingCertificationResult.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';

export function buildPendingCertificationResult({
  id = '11111111-1111-4111-8111-111111111111',
  algorithmEngineVersion = AlgorithmEngineVersion.V3,
  firstName = 'firstName',
  middleName = 'middleName',
  thirdName = 'thirdName',
  lastName = 'lastName',
  externalId = 'externalId',
  nationalStudentId = 'nationalStudentId',
  birthdate = '1990-01-04',
  birthplace = 'Perpignan',
  birthPostalCode = '66000',
  birthINSEECode = null,
  birthCountry = 'France',
  sex = 'F',
  verificationCode = 'CODEVERIF',
  certificationCenter = 'Centre certification FOO',
  startedAt = new Date('2026-11-01'),
  framework = Frameworks.CORE,
  accessModality = ACCESS_MODALITIES.CANDIDAT_LIBRE,
}: Partial<ConstructorParameters<typeof PendingCertificationResult>[0]> = {}) {
  return new PendingCertificationResult({
    id,
    algorithmEngineVersion,
    firstName,
    middleName,
    thirdName,
    lastName,
    externalId,
    nationalStudentId,
    birthdate,
    birthplace,
    birthPostalCode,
    birthINSEECode,
    birthCountry,
    sex,
    verificationCode,
    certificationCenter,
    startedAt,
    framework,
    accessModality,
  });
}
