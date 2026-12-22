import type { ExportCertificationChallengeCapacitiesJob } from '../models/ExportCertificationChallengeCapacitiesJob.ts';

type CertificationChallengeCapacitiesFileRepository = {
  save: (scoring: ExportCertificationChallengeCapacitiesJob) => Promise<void>;
};

/** Writes the capacities of a scoring to the data lake. */
export async function exportCertificationChallengeCapacities({
  scoring,
  certificationChallengeCapacitiesFileRepository,
}: {
  scoring: ExportCertificationChallengeCapacitiesJob;
  certificationChallengeCapacitiesFileRepository: CertificationChallengeCapacitiesFileRepository;
}): Promise<void> {
  await certificationChallengeCapacitiesFileRepository.save(scoring);
}
