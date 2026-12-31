import { featureToggles } from '../../../../../shared/infrastructure/feature-toggles/index.js';
import { JobExpireIn, JobPriority, JobRetry } from '../../../../../shared/infrastructure/jobs/default-config.js';
import { JobRepository } from '../../../../../shared/infrastructure/repositories/jobs/job-repository.js';
import { ExportCertificationChallengeCapacitiesJob } from '../../../domain/models/ExportCertificationChallengeCapacitiesJob.ts';

class ExportCertificationChallengeCapacitiesJobRepository extends JobRepository {
  constructor() {
    super({
      name: ExportCertificationChallengeCapacitiesJob.name,
      retry: JobRetry.STANDARD_RETRY,
      priority: JobPriority.DEFAULT,
      expireIn: JobExpireIn.INFINITE,
    });
  }

  /** Sends the job, unless the export of the capacities is disabled. */
  override async performAsync(job: ExportCertificationChallengeCapacitiesJob): Promise<void> {
    const isExportEnabled = (await featureToggles.get('isCertificationChallengeCapacitiesExportEnabled')) as boolean;
    if (!isExportEnabled) return;

    await super.performAsync(job);
  }
}

export const exportCertificationChallengeCapacitiesJobRepository =
  new ExportCertificationChallengeCapacitiesJobRepository();
