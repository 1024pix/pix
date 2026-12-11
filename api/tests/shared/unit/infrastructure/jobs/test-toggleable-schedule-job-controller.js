import { JobTeam } from '../../../../../src/shared/application/jobs/job-controller.js';
import { JobScheduleController } from '../../../../../src/shared/application/jobs/job-schedule-controller.js';

export const testToggleableScheduleJobSettings = {
  cron: undefined,
  isEnabled: false,
};

export class TestToggleableScheduleJobController extends JobScheduleController {
  constructor() {
    super('Test.ToggleableScheduleJob', {
      description: 'Test scheduled job, toggled by configuration.',
      team: JobTeam.STAFF,
      isIdempotent: true,
      jobCron: testToggleableScheduleJobSettings.cron,
    });
  }

  get isJobEnabled() {
    return testToggleableScheduleJobSettings.isEnabled;
  }

  async handle() {
    return true;
  }
}
