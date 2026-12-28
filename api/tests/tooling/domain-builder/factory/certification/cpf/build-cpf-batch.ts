import { CpfBatch } from '../../../../../../src/certification/cpf/domain/models/CpfBatch.ts';
import type { Result } from '../../../../../../src/certification/cpf/domain/models/Result.ts';

export function buildCpfBatch({
  idFlux = '6e3c7378-1110-497a-0110-dc405f903ed9',
  idClient = '00XXX000',
  idContrat = 'XXXXXX000000',
  certifications = [],
  excludedResults = [],
}: Partial<ConstructorParameters<typeof CpfBatch<Result>>[0]> = {}) {
  return new CpfBatch({ idFlux, idClient, idContrat, certifications, excludedResults });
}
