import { expect } from 'chai';

import { jobControllers, jobControllersByContext } from '../../jobs.js';
import { renderJobsDocumentation } from '../../scripts/generate-jobs-documentation.js';
import { JobController } from '../../src/shared/application/jobs/job-controller.js';

describe('Unit | jobs', function () {
  it('lists job controllers that instantiate without arguments', function () {
    const jobs = jobControllers.map((JobControllerClass) => new JobControllerClass());

    expect(jobs).to.have.lengthOf(jobControllers.length);
    jobs.forEach((job) => expect(job).to.be.an.instanceOf(JobController));
  });

  it('lists each job controller once', function () {
    const classNames = jobControllers.map((JobControllerClass) => JobControllerClass.name);

    expect(new Set(classNames).size).to.equal(classNames.length);
  });

  it('gives every job a distinct queue name', function () {
    const jobNames = jobControllers.map((JobControllerClass) => String(new JobControllerClass().jobName));

    expect(new Set(jobNames).size).to.equal(jobNames.length);
  });

  it('documents every job with its queue name and description', function () {
    const documentation = renderJobsDocumentation(jobControllersByContext);

    for (const JobControllerClass of jobControllers) {
      const job = new JobControllerClass();
      expect(documentation).to.include(`### ${job.jobName}\n\n${job.description}\n`);
    }
  });

  it('documents the idempotency of every job, with what a second run changes when it is not idempotent', function () {
    const documentation = renderJobsDocumentation(jobControllersByContext);

    for (const JobControllerClass of jobControllers) {
      const job = new JobControllerClass();
      const expectedLine = job.isIdempotent ? '✅ Idempotent.' : `⚠️ Non idempotent : ${job.idempotencyDebt}`;
      const jobSection = documentation.split(`### ${job.jobName}\n`)[1].split('\n### ')[0];
      expect(jobSection).to.include(`\n\n${expectedLine}`);
    }
  });

  it('counts the idempotent and not idempotent jobs of each team', function () {
    class IdempotentJobController extends JobController {
      constructor() {
        super('IdempotentJob', { description: 'Does it.', team: 'staff', isIdempotent: true });
      }
    }
    class NotIdempotentJobController extends JobController {
      constructor() {
        super('NotIdempotentJob', {
          description: 'Does it again.',
          team: 'staff',
          isIdempotent: false,
          idempotencyDebt: 'Each run does it again.',
        });
      }
    }
    class OtherTeamJobController extends JobController {
      constructor() {
        super('OtherTeamJob', { description: 'Does it.', team: 'acces', isIdempotent: true });
      }
    }

    const documentation = renderJobsDocumentation({
      first: [IdempotentJobController, NotIdempotentJobController],
      second: [OtherTeamJobController],
    });

    expect(documentation).to.include(
      [
        '| 👥 Équipe | Jobs | ✅ Idempotents | ⚠️ Non idempotents |',
        '| --- | --- | --- | --- |',
        '| `acces` | 1 | 1 | 0 |',
        '| `staff` | 2 | 1 | 1 |',
      ].join('\n'),
    );
  });

  it('lists the jobs of each team, with what a second run changes when a job is not idempotent', function () {
    class IdempotentJobController extends JobController {
      constructor() {
        super('IdempotentJob', { description: 'Does it.', team: 'staff', isIdempotent: true });
      }
    }
    class NotIdempotentJobController extends JobController {
      constructor() {
        super('NotIdempotentJob', {
          description: 'Does it again.',
          team: 'staff',
          isIdempotent: false,
          idempotencyDebt: 'Each run does it again.',
        });
      }
    }
    class OtherTeamJobController extends JobController {
      constructor() {
        super('OtherTeamJob', { description: 'Does it.', team: 'acces', isIdempotent: true });
      }
    }

    const documentation = renderJobsDocumentation({
      first: [IdempotentJobController, OtherTeamJobController],
      second: [NotIdempotentJobController],
    });

    expect(documentation).to.include(
      [
        '### 👥 acces',
        '',
        '- ✅ `OtherTeamJob`',
        '',
        '### 👥 staff',
        '',
        '- ✅ `IdempotentJob`',
        '- ⚠️ `NotIdempotentJob` : Each run does it again.',
      ].join('\n'),
    );
  });
});
