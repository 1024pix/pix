import { expect } from 'chai';

import {
  checkJobGroups,
  JobController,
  JobGroup,
  JobTeam,
} from '../../../../../src/shared/application/jobs/job-controller.js';
import { EntityValidationError } from '../../../../../src/shared/domain/errors.js';
import { JobExpireIn } from '../../../../../src/shared/infrastructure/jobs/default-config.js';
import { catchErr, catchErrSync } from '../../../../tooling/test-utils/error.ts';

describe('Unit | Shared | Application | Jobs | JobController', function () {
  const description = 'Does something, for some reason.';
  const team = JobTeam.STAFF;
  const isIdempotent = true;

  it('should require a job name', async function () {
    // given
    const jobName = null;

    // when
    const error = catchErrSync((jobName) => new JobController(jobName, { description, team, isIdempotent }))(jobName);

    // then
    expect(error).to.be.instanceOf(EntityValidationError);
  });

  it('should require a description, naming the job to fix', async function () {
    // given
    class UndocumentedJobController extends JobController {
      constructor() {
        super('UndocumentedJob');
      }
    }

    // when
    const error = catchErrSync(() => new UndocumentedJobController())();

    // then
    expect(error).to.be.instanceOf(Error).and.not.instanceOf(EntityValidationError);
    expect(error.message).to.equal(
      'Job "UndocumentedJob" (UndocumentedJobController) has no description. ' +
        'Pass a "description" option to the JobController constructor saying what the job does and when it runs: ' +
        'the documentation of the jobs is generated from it (npm run doc:jobs).',
    );
  });

  it('should reject a blank description', async function () {
    // when
    const error = catchErrSync(() => new JobController('jobName', { description: '   ', team }))();

    // then
    expect(error.message).to.match(/^Job "jobName" \(JobController\) has no description\./);
  });

  it('should require an owner team, naming the job to fix', async function () {
    // when
    const error = catchErrSync(() => new JobController('jobName', { description }))();

    // then
    expect(error).to.be.instanceOf(Error).and.not.instanceOf(EntityValidationError);
    expect(error.message).to.equal(
      'Job "jobName" (JobController) has no owner team. ' +
        `Pass a "team" option to the JobController constructor, one of JobTeam [${Object.values(JobTeam)}].`,
    );
  });

  it('should reject a team outside JobTeam', async function () {
    // when
    const error = catchErrSync(() => new JobController('jobName', { description, team: 'team-nope' }))();

    // then
    expect(error.message).to.match(/^Job "jobName" \(JobController\) has no owner team\./);
  });

  it('should require an idempotency declaration, naming the job to fix', async function () {
    // when
    const error = catchErrSync(() => new JobController('jobName', { description, team }))();

    // then
    expect(error).to.be.instanceOf(Error).and.not.instanceOf(EntityValidationError);
    expect(error.message).to.equal(
      'Job "jobName" (JobController) does not declare its idempotency. ' +
        'Pass an "isIdempotent" option to the JobController constructor, true or false: ' +
        'pg-boss can run a job more than once, so each job says whether a second run changes anything.',
    );
  });

  it('should reject an idempotency that is not a boolean', async function () {
    // when
    const error = catchErrSync(() => new JobController('jobName', { description, team, isIdempotent: 'yes' }))();

    // then
    expect(error.message).to.match(/^Job "jobName" \(JobController\) does not declare its idempotency\./);
  });

  it('should require a not idempotent job to say what a second run changes', async function () {
    // when
    const error = catchErrSync(() => new JobController('jobName', { description, team, isIdempotent: false }))();

    // then
    expect(error.message).to.equal(
      'Job "jobName" (JobController) is declared not idempotent without saying why. ' +
        'Pass an "idempotencyDebt" option to the JobController constructor saying what a second run changes.',
    );
  });

  it('should reject a blank idempotency debt', async function () {
    // when
    const error = catchErrSync(
      () =>
        new JobController('jobName', {
          description,
          team,
          isIdempotent: false,
          idempotencyDebt: '   ',
        }),
    )();

    // then
    expect(error.message).to.match(/^Job "jobName" \(JobController\) is declared not idempotent without saying why\./);
  });

  it('should accept a not idempotent job that says what a second run changes', async function () {
    // given
    const idempotencyDebt = 'Each run sends the email again.';

    // when
    const controller = new JobController('jobName', {
      description,
      team,
      isIdempotent: false,
      idempotencyDebt,
    });

    // then
    expect(controller.isIdempotent).to.be.false;
    expect(controller.idempotencyDebt).to.equal(idempotencyDebt);
  });

  it('should reject an idempotency debt on an idempotent job', async function () {
    // when
    const error = catchErrSync(
      () => new JobController('jobName', { description, team, isIdempotent, idempotencyDebt: 'Some debt.' }),
    )();

    // then
    expect(error.message).to.equal(
      'Job "jobName" (JobController) is declared idempotent with an "idempotencyDebt". ' +
        'Remove the "idempotencyDebt" option, or declare the job not idempotent.',
    );
  });

  it('should require a valid job group', async function () {
    // given
    const jobGroup = 'is-invalid-group';

    // when
    const error = catchErrSync(
      (jobGroup) => new JobController('jobName', { description, team, isIdempotent, jobGroup }),
    )(jobGroup);

    // then
    expect(error).to.be.instanceOf(EntityValidationError);
  });

  it('should create a JobController', async function () {
    // given
    const jobName = 'jobName';
    const jobGroup = JobGroup.DEFAULT;
    const expireIn = JobExpireIn.INFINITE;

    // when
    const controller = new JobController(jobName, { description, team, isIdempotent });

    // then
    expect(controller).to.be.instanceOf(JobController).and.to.deep.equal({
      jobName,
      description,
      team,
      isIdempotent,
      idempotencyDebt: undefined,
      jobGroup,
      expireIn,
      isDeadLetterQueueEnabled: false,
      localConcurrency: 2,
    });
  });

  it('should set isDeadLetterQueueEnabled to false by default', function () {
    // when
    const controller = new JobController('jobName', { description, team, isIdempotent });

    // then
    expect(controller.isDeadLetterQueueEnabled).to.be.false;
  });

  it('should allow enabling the dead letter queue', function () {
    // when
    const controller = new JobController('jobName', {
      description,
      team,
      isIdempotent,
      isDeadLetterQueueEnabled: true,
    });

    // then
    expect(controller.isDeadLetterQueueEnabled).to.be.true;
  });

  it('should set isJobEnabled to true by default', function () {
    // when
    const controller = new JobController('jobName', { description, team, isIdempotent });

    // then
    expect(controller.isJobEnabled).to.be.true;
  });

  it('should set legacyName to null by default', function () {
    // when
    const controller = new JobController('jobName', { description, team, isIdempotent });

    // then
    expect(controller.legacyName).to.be.null;
  });

  context('#checkJobGroups', function () {
    it('should throws an error when no groups given', async function () {
      // given
      const error = await catchErr(checkJobGroups)();

      // then
      expect(error).to.be.instanceOf(Error);
      expect(error.message).to.equal('Job groups are mandatory');
    });
    it('should throws an error when group is not valid', async function () {
      // given
      const error = await catchErr(checkJobGroups)(['pouet']);

      // then
      expect(error).to.be.instanceOf(Error);
      expect(error.message).to.equal(`Job group invalid, allowed Job groups are [${Object.values(JobGroup)}]`);
    });
  });
});
