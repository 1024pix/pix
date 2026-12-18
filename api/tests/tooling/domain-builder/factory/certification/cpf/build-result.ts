import { Result, RESULT_STATUSES } from '../../../../../../src/certification/cpf/domain/models/Result.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';

export function buildResult({
  idTechnique = '11111111-1111-4111-8111-111111111111',
  algorithmEngineVersion = AlgorithmEngineVersion.V3,
  status = RESULT_STATUSES.VALIDATED,
  framework = Frameworks.CORE,
  startedAt = new Date('2026-11-01T09:00:00Z'),
  deliveredAt = new Date('2026-11-15T09:00:00Z'),
  pixScore = 450,
  modaliteAcces = 'CANDIDAT_LIBRE',
  nomNaissance = 'Summers',
  prenom1 = 'Buffy',
  prenom2 = 'Anne',
  prenom3 = null,
  birthdate = '1981-01-19',
  birthINSEECode = '75115',
  birthPostalCode = null,
}: Partial<ConstructorParameters<typeof Result>[0]> = {}) {
  return new Result({
    idTechnique,
    algorithmEngineVersion,
    status,
    framework,
    startedAt,
    deliveredAt,
    pixScore,
    modaliteAcces,
    nomNaissance,
    prenom1,
    prenom2,
    prenom3,
    birthdate,
    birthINSEECode,
    birthPostalCode,
  });
}
