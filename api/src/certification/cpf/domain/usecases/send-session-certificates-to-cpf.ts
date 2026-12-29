import { CpfBatchCreation } from '../models/CpfBatchCreation.ts';
import type { Result, RsCode } from '../models/Result.ts';

type CpfConfiguration = { idClient?: string; idContrat?: string; rsCodes: RsCode[] };

type ResultRepository = {
  findPublishedBySessionId: (sessionId: number) => Promise<Result[]>;
};

export type CpfSelection = {
  publishedCount: number;
  outOfScopeCount: number;
  cpfBatchCreation: CpfBatchCreation;
};

export async function sendSessionCertificatesToCpf({
  sessionId,
  idFlux,
  cpfConfiguration,
  resultRepository,
}: {
  sessionId: number;
  idFlux: string;
  cpfConfiguration: CpfConfiguration;
  resultRepository: ResultRepository;
}): Promise<CpfSelection> {
  const publishedResults = await resultRepository.findPublishedBySessionId(sessionId);
  const resultsInCpfScope = publishedResults.filter((result) => result.isInCpfScope(cpfConfiguration.rsCodes));

  const cpfBatchCreation = CpfBatchCreation.create({
    idFlux,
    idClient: cpfConfiguration.idClient,
    idContrat: cpfConfiguration.idContrat,
    rsCodes: cpfConfiguration.rsCodes,
    results: resultsInCpfScope,
  });

  return {
    publishedCount: publishedResults.length,
    outOfScopeCount: publishedResults.length - resultsInCpfScope.length,
    cpfBatchCreation,
  };
}
