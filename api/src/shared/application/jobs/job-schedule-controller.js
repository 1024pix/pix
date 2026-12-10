import { JobConcurrency } from '../../infrastructure/jobs/default-config.js';
import { JobController } from './job-controller.js';

export class JobScheduleController extends JobController {
  constructor(jobName, { jobCron, localConcurrency, ...options } = {}) {
    super(jobName, {
      localConcurrency: localConcurrency ?? JobConcurrency.LOW,
      ...options,
    });
    this.jobCron = jobCron;
  }
}
