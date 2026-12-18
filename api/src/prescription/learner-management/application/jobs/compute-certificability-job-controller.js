import { config } from '../../../../../config/config.js';
import { JobController, JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import chunk from '../../../../shared/infrastructure/utils/chunk.ts';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { ComputeCertificabilityJob } from '../../domain/models/jobs/ComputeCertificabilityJob.js';
import { usecases } from '../../domain/usecases/index.js';

export class ComputeCertificabilityJobController extends JobController {
  constructor() {
    super(ComputeCertificabilityJob.name, {
      description:
        'Calcule et enregistre la certificabilité des prescrits dont les identifiants sont fournis. Planifié par lots par ScheduleComputeOrganizationLearnersCertificabilityJob.',
      team: JobTeam.PRESCRIPTION,
      isIdempotent: true,
      localConcurrency: config.pgBoss.computeCertificabilityJobLocalConcurrency,
    });
  }

  get isJobEnabled() {
    return config.pgBoss.computeCertificabilityJobEnabled;
  }

  async handle({ data }) {
    const batchSize = await this.#getBatchSize();

    for (const organizationLearnerIds of chunk(data.organizationLearnerIds, batchSize)) {
      try {
        await usecases.computeOrganizationLearnersCertificability({ organizationLearnerIds });
      } catch (err) {
        logger.error(
          { err, organizationLearnerIds },
          'An error occured in ComputeCertificabilityJobController when computing certificability for a batch of learners, retrying them one by one',
        );
        await this.#computeOneByOne(organizationLearnerIds);
      }
    }
  }

  async #computeOneByOne(organizationLearnerIds) {
    for (const organizationLearnerId of organizationLearnerIds) {
      try {
        await usecases.computeOrganizationLearnersCertificability({ organizationLearnerIds: [organizationLearnerId] });
      } catch (err) {
        logger.error(
          { err, organizationLearnerId },
          `An error occured in ComputeCertificabilityJobController when computing certificability for learner ${organizationLearnerId}`,
        );
      }
    }
  }

  async #getBatchSize() {
    const batchSize = await featureToggles.get('computeCertificabilityBatchSize');
    // Chunks of size 0 would never end
    if (!Number.isInteger(batchSize) || batchSize < 1) {
      throw new Error(`Feature toggle computeCertificabilityBatchSize must be a positive integer, got ${batchSize}`);
    }
    return batchSize;
  }
}
