import { CronExpressionParser } from 'cron-parser';
import dayjs from 'dayjs';

import { config } from '../../../../../config/config.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { JobScheduleController } from '../../../../shared/application/jobs/job-schedule-controller.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import * as organizationLearnerRepository from '../../../organization-learner/infrastructure/repositories/organization-learner-repository.js';
import { ComputeCertificabilityJob } from '../../domain/models/jobs/ComputeCertificabilityJob.js';
import { computeCertificabilityJobRepository } from '../../infrastructure/repositories/jobs/compute-certificability-job-repository.js';

class ScheduleComputeOrganizationLearnersCertificabilityJobController extends JobScheduleController {
  constructor() {
    super('ScheduleComputeOrganizationLearnersCertificabilityJob', {
      description:
        "Sélectionne périodiquement les prescrits dont l'activité récente nécessite un recalcul de certificabilité, et planifie des ComputeCertificabilityJob par lots.",
      team: JobTeam.PRESCRIPTION,
      isIdempotent: true,
      jobCron: config.features.scheduleComputeOrganizationLearnersCertificability.cron,
    });
  }

  get legacyName() {
    return 'ComputeOrganizationLearnersCertificabilityJob';
  }

  async handle({
    dependencies = { organizationLearnerRepository, computeCertificabilityJobRepository, config, logger },
  }) {
    const { chunkSize, cron: cronConfig } =
      dependencies.config.features.scheduleComputeOrganizationLearnersCertificability;

    const batchMode = await featureToggles.get('scheduleCertificabilityBatchMode');

    const parsedCron = CronExpressionParser.parse(cronConfig, { tz: 'Europe/Paris' });
    const toUserActivityDate = parsedCron.prev().toDate();
    const fromUserActivityDate = dayjs(toUserActivityDate).subtract(1, 'day').toDate();

    const organizationLearnerIds =
      await dependencies.organizationLearnerRepository.findByOrganizationsWhichNeedToComputeCertificability({
        fromUserActivityDate,
        toUserActivityDate,
      });

    dependencies.logger.info(
      `ScheduleComputeOrganizationLearnersCertificabilityJobHandler - Total learners to compute : ${organizationLearnerIds.length}`,
    );

    let totalJobsInserted = 0;

    for (let offset = 0; offset < organizationLearnerIds.length; offset += chunkSize) {
      const chunkIds = organizationLearnerIds.slice(offset, offset + chunkSize);

      if (!batchMode) {
        const jobs = chunkIds.map(
          (organizationLearnerId) => new ComputeCertificabilityJob({ organizationLearnerIds: [organizationLearnerId] }),
        );
        await dependencies.computeCertificabilityJobRepository.performManyAsync(jobs);
        totalJobsInserted += jobs.length;
      } else {
        await dependencies.computeCertificabilityJobRepository.performAsync(
          new ComputeCertificabilityJob({ organizationLearnerIds: chunkIds }),
        );
        totalJobsInserted += 1;
      }

      dependencies.logger.info(
        `ScheduleComputeOrganizationLearnersCertificabilityJobHandler - Offset : ${offset}, ids count : ${chunkIds.length}, jobs inserted count : ${totalJobsInserted}`,
      );
    }

    dependencies.logger.info(
      `ScheduleComputeOrganizationLearnersCertificabilityJobHandler - Total jobs inserted count : ${totalJobsInserted}`,
    );
  }
}

export { ScheduleComputeOrganizationLearnersCertificabilityJobController };
