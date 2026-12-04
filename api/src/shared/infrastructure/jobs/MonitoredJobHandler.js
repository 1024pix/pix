import dayjs from 'dayjs';

class MonitoredJobHandler {
  constructor(handler, logger) {
    this.handler = handler;
    this.logger = logger;
  }

  async handle(job) {
    let result;
    try {
      this.logJobStarting(job);
      result = await this.handler.handle({ data: job.data, jobId: job.id });
    } catch (error) {
      this.logJobFailed(job, error);
      throw error;
    }
    this.logJobCompleted(job);
    return result;
  }

  logJobStarting(job) {
    this.logger.info(
      {
        type: 'JOB_LOG',
        jobId: job.id,
        data: job.data,
      },
      'PGBOSS JOB STARTING',
    );
  }

  logJobCompleted(job) {
    const createdOn = dayjs(job.createdOn);
    const startedOn = dayjs(job.startedOn);
    const completedOn = dayjs();
    const totalTime = completedOn.diff(createdOn, 'second', true);
    const executionTime = completedOn.diff(startedOn, 'second', true);

    this.logger.info(
      {
        event: 'pg-boss-execution-time',
        type: 'JOB_LOG_EXEC_TIME',
        jobId: job.id,
        executionTime,
        totalTime,
      },
      'PGBOSS JOB COMPLETED',
    );
  }

  logJobFailed(job, error) {
    const createdOn = dayjs(job.createdOn);
    const startedOn = dayjs(job.startedOn);
    const endedOn = dayjs();
    const totalTime = endedOn.diff(createdOn, 'second', true);
    const executionTime = endedOn.diff(startedOn, 'second', true);

    this.logger.error(
      {
        type: 'JOB_LOG_ERROR',
        message: 'Job failed',
        jobId: job.id,
        data: job.data,
        error: error?.message,
        stack: error?.stack,
        executionTime,
        totalTime,
      },
      'PGBOSS ERROR IN JOB',
    );
  }
}

export { MonitoredJobHandler };
