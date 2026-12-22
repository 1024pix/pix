import { expect } from 'chai';

import { ExportCertificationChallengeCapacitiesJob } from '../../../../../../../src/certification/evaluation/domain/models/ExportCertificationChallengeCapacitiesJob.ts';
import { exportCertificationChallengeCapacitiesJobRepository } from '../../../../../../../src/certification/evaluation/infrastructure/repositories/jobs/export-certification-challenge-capacities-job-repository.ts';
import { EMPTY_CORRELATION_INFO } from '../../../../../../../src/shared/infrastructure/execution-context-manager.js';
import { featureToggles } from '../../../../../../../src/shared/infrastructure/feature-toggles/index.js';
import { JobPriority } from '../../../../../../../src/shared/infrastructure/jobs/default-config.js';

/** The assertions on the jobs sent, added to chai by the test tooling. */
type JobAssertion = {
  performed: {
    withJob: (job: object) => Promise<void>;
    withJobsCount: (count: number) => Promise<void>;
  };
};
const expectJob = (name: string) => expect(name).to.have.been as unknown as JobAssertion;

describe('Integration | Repository | Jobs | ExportCertificationChallengeCapacitiesJobRepository', function () {
  const job = new ExportCertificationChallengeCapacitiesJob({
    certificationCourseId: 3,
    scoredAt: new Date('2026-12-22T10:00:00Z'),
    capacities: [{ certificationChallengeId: 11, answerId: 21, capacity: 0.5 }],
  });

  describe('#performAsync', function () {
    it('should publish a job', async function () {
      // given
      await featureToggles.set('isCertificationChallengeCapacitiesExportEnabled', true);

      // when
      await exportCertificationChallengeCapacitiesJobRepository.performAsync(job);

      // then
      await expectJob(ExportCertificationChallengeCapacitiesJob.name).performed.withJob({
        retryLimit: 10,
        retryDelay: 30,
        retryBackoff: true,
        priority: JobPriority.DEFAULT,
        data: {
          certificationCourseId: 3,
          scoredAt: '2026-12-22T10:00:00.000Z',
          capacities: [{ certificationChallengeId: 11, answerId: 21, capacity: 0.5 }],
          correlationContext: EMPTY_CORRELATION_INFO,
        },
      });
    });

    it('should not publish a job when the export is disabled', async function () {
      // given
      await featureToggles.set('isCertificationChallengeCapacitiesExportEnabled', false);

      // when
      await exportCertificationChallengeCapacitiesJobRepository.performAsync(job);

      // then
      await expectJob(ExportCertificationChallengeCapacitiesJob.name).performed.withJobsCount(0);
    });
  });
});
