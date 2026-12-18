import { CpfBatchCreation } from '../../../../../../src/certification/cpf/domain/models/CpfBatchCreation.ts';

export function buildCpfBatchCreation({
  idFlux = '6e3c7378-1110-497a-0110-dc405f903ed9',
  idClient = '00XXX000',
  idContrat = 'XXXXXX000000',
  rsCodes = [
    { code: 'RS6894', startDate: '2024-11-28' },
    { code: 'RS5875', startDate: '2022-02-25' },
  ],
  validatedResults = [],
  excludedResults = [],
}: Partial<ConstructorParameters<typeof CpfBatchCreation>[0]> = {}) {
  return new CpfBatchCreation({ idFlux, idClient, idContrat, rsCodes, validatedResults, excludedResults });
}
