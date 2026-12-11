import Joi from 'joi';

import { config } from '../../../../config/config.js';
import { EntityValidationError } from '../../domain/errors.js';
import { JobExpireIn } from '../../infrastructure/jobs/default-config.js';

export const JobGroup = {
  DEFAULT: 'default',
  MADDO: 'maddo',
};

/**
 * Teams owning the jobs, the GitHub teams of `.github/CODEOWNERS` without their `team-` prefix
 * @readonly
 * @enum {string}
 */
export const JobTeam = Object.freeze({
  ACCES: 'acces',
  ACQUISITION: 'acquisition',
  CAPTAINS: 'captains',
  CERTIFICATION: 'certification',
  CONTENU: 'contenu',
  DATA: 'data',
  DEVCOMP: 'devcomp',
  PRESCRIPTION: 'prescription',
  STAFF: 'staff',
  COMBINIX: 'combinix',
});

export function checkJobGroups(jobGroups) {
  if (!jobGroups) throw new Error('Job groups are mandatory');
  for (const jobGroup of jobGroups) {
    if (!Object.values(JobGroup).includes(jobGroup)) {
      throw new Error(`Job group invalid, allowed Job groups are [${Object.values(JobGroup)}]`);
    }
  }
}

export class JobController {
  /**
   * @param {string} jobName - name of the pg-boss queue
   * @param {object} options
   * @param {string} options.description - what the job does and when it runs, for the generated documentation (`npm run doc:jobs`)
   * @param {string} options.team - the JobTeam owning the job, who can confirm what it does and why
   * @param {boolean} options.isIdempotent - whether the job is functionally idempotent: running it a second time, after a
   *   successful run with the same data, changes nothing that a user, another job or an external system can observe (no
   *   second email, no second call to a third party, no different result, no job failure). Technical rewrites that no one
   *   reads as a change, such as an update date or a new row superseding an identical one, do not count. pg-boss can run a
   *   job more than once (retry, deployment, duplicate enqueue), so a job that is not idempotent is a debt to explain.
   * @param {string} [options.idempotencyDebt] - what a second run visibly changes, mandatory when the job is not idempotent
   * @param {string} [options.jobGroup]
   * @param {number} [options.expireIn]
   * @param {number} [options.localConcurrency] - how many concurrent jobs can be processed at the same time in the queue.
   * @param {boolean} [options.isDeadLetterQueueEnabled]
   */
  constructor(jobName, options = {}) {
    this.jobName = jobName;
    this.description = options.description;
    this.team = options.team;
    this.isIdempotent = options.isIdempotent;
    this.idempotencyDebt = options.idempotencyDebt;
    this.#requireDocumentation();
    this.jobGroup = options.jobGroup ?? JobGroup.DEFAULT;
    this.expireIn = options.expireIn ?? JobExpireIn.INFINITE;
    this.isDeadLetterQueueEnabled = options.isDeadLetterQueueEnabled ?? false;
    this.localConcurrency = options.localConcurrency ?? config.pgBoss.localConcurrency;

    this.#validate();
  }

  get isJobEnabled() {
    return true;
  }

  /**
   * @returns {string | null}
   */
  get legacyName() {
    return null;
  }

  // Developer errors, not entity validation ones: the message says which job to fix and how
  #requireDocumentation() {
    const job = `Job "${this.jobName}" (${this.constructor.name})`;
    if (typeof this.description !== 'string' || this.description.trim() === '') {
      throw new Error(
        `${job} has no description. ` +
          'Pass a "description" option to the JobController constructor saying what the job does and when it runs: ' +
          'the documentation of the jobs is generated from it (npm run doc:jobs).',
      );
    }
    if (!Object.values(JobTeam).includes(this.team)) {
      throw new Error(
        `${job} has no owner team. ` +
          `Pass a "team" option to the JobController constructor, one of JobTeam [${Object.values(JobTeam)}].`,
      );
    }
    if (typeof this.isIdempotent !== 'boolean') {
      throw new Error(
        `${job} does not declare its idempotency. ` +
          'Pass an "isIdempotent" option to the JobController constructor, true or false: ' +
          'pg-boss can run a job more than once, so each job says whether a second run changes anything.',
      );
    }
    const hasIdempotencyDebt = typeof this.idempotencyDebt === 'string' && this.idempotencyDebt.trim() !== '';
    if (!this.isIdempotent && !hasIdempotencyDebt) {
      throw new Error(
        `${job} is declared not idempotent without saying why. ` +
          'Pass an "idempotencyDebt" option to the JobController constructor saying what a second run changes.',
      );
    }
    if (this.isIdempotent && this.idempotencyDebt !== undefined) {
      throw new Error(
        `${job} is declared idempotent with an "idempotencyDebt". ` +
          'Remove the "idempotencyDebt" option, or declare the job not idempotent.',
      );
    }
  }

  #schema = Joi.object({
    jobName: Joi.string().required(),
    jobGroup: Joi.string()
      .required()
      .valid(...Object.values(JobGroup)),
  });

  #validate() {
    const { error } = this.#schema.validate(this, { allowUnknown: true });
    if (error) {
      throw EntityValidationError.fromJoiErrors(error.details);
    }
  }
}
