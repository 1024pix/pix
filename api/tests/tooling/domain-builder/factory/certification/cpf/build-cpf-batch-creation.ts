import { CpfBatchCreation } from '../../../../../../src/certification/cpf/domain/models/CpfBatchCreation.ts';

export function buildCpfBatchCreation({
  idFlux = '6e3c7378-1110-497a-0110-dc405f903ed9',
  idClient = '00XXX000',
  idContrat = 'XXXXXX000000',
  certifications = [],
  excludedResults = [],
}: Partial<ConstructorParameters<typeof CpfBatchCreation>[0]> = {}) {
  return new CpfBatchCreation({ idFlux, idClient, idContrat, certifications, excludedResults });
}
