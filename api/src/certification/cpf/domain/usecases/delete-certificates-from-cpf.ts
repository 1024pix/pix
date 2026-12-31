import type { UUID } from 'node:crypto';

import type { DeletedCertificationResult } from '../../../../shared/domain/events/CertificationResultsDeletedEvent.ts';
import { CpfBatch } from '../models/CpfBatch.ts';
import type { DeletedResult } from '../models/DeletedResult.ts';
import type { RsCode } from '../models/PassageCertification.ts';

type CpfConfiguration = { idClient?: string; idContrat?: string; rsCodes: RsCode[] };

type CpfSendingRepository = {
  findSentIds: (certificationResultIds: UUID[]) => Promise<UUID[]>;
};

type DeletedResultRepository = {
  find: (deletedCertificationResults: DeletedCertificationResult[]) => Promise<DeletedResult[]>;
};

export async function deleteCertificatesFromCpf({
  deletedCertificationResults,
  idFlux,
  cpfConfiguration,
  cpfSendingRepository,
  deletedResultRepository,
}: {
  deletedCertificationResults: DeletedCertificationResult[];
  idFlux: string;
  cpfConfiguration: CpfConfiguration;
  cpfSendingRepository: CpfSendingRepository;
  deletedResultRepository: DeletedResultRepository;
}): Promise<{ previouslySentCount: number; notFoundIds: UUID[]; cpfBatchDeletion: CpfBatch<DeletedResult> }> {
  const sentIds = new Set(
    await cpfSendingRepository.findSentIds(
      deletedCertificationResults.map(({ certificationResultId }) => certificationResultId),
    ),
  );
  const results = await deletedResultRepository.find(
    deletedCertificationResults.filter(({ certificationResultId }) => sentIds.has(certificationResultId)),
  );

  const foundIds = new Set(results.map(({ idTechnique }) => idTechnique));
  const notFoundIds = [...sentIds].filter((id) => !foundIds.has(id));

  const cpfBatchDeletion = CpfBatch.create({
    idFlux,
    idClient: cpfConfiguration.idClient,
    idContrat: cpfConfiguration.idContrat,
    rsCodes: cpfConfiguration.rsCodes,
    results,
  });
  return { previouslySentCount: sentIds.size, notFoundIds, cpfBatchDeletion };
}
