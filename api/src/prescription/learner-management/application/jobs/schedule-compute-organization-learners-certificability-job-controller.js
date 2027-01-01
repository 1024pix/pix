import { CronExpressionParser } from 'cron-parser';
import dayjs from 'dayjs';

import { config } from '../../../../../config/config.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { JobScheduleController } from '../../../../shared/application/jobs/job-schedule-controller.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import chunk from '../../../../shared/infrastructure/utils/chunk.ts';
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
    dependencies = {
      organizationLearnerRepository,
      computeCertificabilityJobRepository,
      config,
      logger,
    },
  }) {
    const { chunkSize, cron: cronConfig } =
      dependencies.config.features.scheduleComputeOrganizationLearnersCertificability;

    const parsedCron = CronExpressionParser.parse(cronConfig, { tz: 'Europe/Paris' });
    const toUserActivityDate = parsedCron.prev().toDate();
    const fromUserActivityDate = dayjs(toUserActivityDate).subtract(1, 'day').toDate();

    const onlyNonCertifiable = await featureToggles.get('computeCertificabilityOnlyForNonCertifiableLearners');

    const organizationLearnerIds =
      await dependencies.organizationLearnerRepository.findByOrganizationsWhichNeedToComputeCertificability({
        fromUserActivityDate,
        toUserActivityDate,
        onlyNonCertifiable,
      });

    dependencies.logger.info(
      `ScheduleComputeOrganizationLearnersCertificabilityJobHandler - Total learners to compute : ${organizationLearnerIds.length}`,
    );

    const organizationLearnerIdsChunks = chunk(organizationLearnerIds, chunkSize);

    for (const organizationLearnerIdsChunk of organizationLearnerIdsChunks) {
      await dependencies.computeCertificabilityJobRepository.performAsync(
        new ComputeCertificabilityJob({ organizationLearnerIds: organizationLearnerIdsChunk }),
      );
    }

    dependencies.logger.info(
      `ScheduleComputeOrganizationLearnersCertificabilityJobHandler - Total jobs inserted count : ${organizationLearnerIdsChunks.length}`,
    );
  }
}

export { ScheduleComputeOrganizationLearnersCertificabilityJobController };
