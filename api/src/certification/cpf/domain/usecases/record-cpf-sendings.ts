import type { UUID } from 'node:crypto';

import type { CpfBatchCreation } from '../models/CpfBatchCreation.ts';

type CpfSendingRepository = {
  saveSent: (params: { certificationResultIds: UUID[]; idFlux: string; sentAt: Date }) => Promise<void>;
  saveExcluded: (
    excludedCertifications: { certificationResultId: UUID; exclusionReasons: string[] }[],
  ) => Promise<void>;
};

export async function recordCpfSendings({
  cpfBatchCreation,
  sentAt,
  cpfSendingRepository,
}: {
  cpfBatchCreation: CpfBatchCreation;
  sentAt: Date;
  cpfSendingRepository: CpfSendingRepository;
}): Promise<void> {
  const { idFlux, validatedResults, excludedResults } = cpfBatchCreation;

  await cpfSendingRepository.saveSent({
    certificationResultIds: validatedResults.map(({ idTechnique }) => idTechnique),
    idFlux,
    sentAt,
  });
  await cpfSendingRepository.saveExcluded(
    excludedResults.map(({ idTechnique, exclusionReasons }) => ({
      certificationResultId: idTechnique,
      exclusionReasons,
    })),
  );
}
