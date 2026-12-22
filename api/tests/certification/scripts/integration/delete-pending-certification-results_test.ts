import { expect } from 'chai';
import sinon from 'sinon';

import { DeletePendingCertificationResults } from '../../../../src/certification/scripts/delete-pending-certification-results.ts';
import { databaseBuilder, knex } from '../../../tooling/databases.js';
import { catchErr } from '../../../tooling/test-utils/error.ts';

type ScriptParams = Parameters<DeletePendingCertificationResults['handle']>[0];

describe('Certification | Scripts | Integration | DeletePendingCertificationResults', function () {
  let script: DeletePendingCertificationResults;
  let logger: { info: sinon.SinonStub; error: sinon.SinonStub };
  let sleep: sinon.SinonStub;

  beforeEach(function () {
    script = new DeletePendingCertificationResults();
    logger = { info: sinon.stub(), error: sinon.stub() };
    sleep = sinon.stub().resolves();
  });

  function buildResult({ certificationCourseId, status }: { certificationCourseId: number; status: string }) {
    databaseBuilder.factory.buildCertificationCourse({ id: certificationCourseId });
    const { id: certificationResultId } = databaseBuilder.factory.buildCertificationResult({ status });
    databaseBuilder.factory.buildUserCertificationResult({ certificationResultId, certificationCourseId });
  }

  async function findRemainingCertificationCourseIds() {
    return knex('user_certification_results').orderBy('certificationCourseId').pluck('certificationCourseId');
  }

  function handle(options: Partial<ScriptParams['options']>) {
    return script.handle({
      command: '',
      logger: logger as unknown as ScriptParams['logger'],
      options: { dryRun: false, throttleDelay: 5, startId: 1, chunkSize: 3, ...options },
      dependencies: { sleep },
    });
  }

  function infoLogs() {
    return logger.info.args.map(([message]) => message as string).slice(1);
  }

  it('deletes pending results with their links and competence results, and keeps the others', async function () {
    // given
    buildResult({ certificationCourseId: 1, status: 'pending' });
    buildResult({ certificationCourseId: 2, status: 'validated' });
    buildResult({ certificationCourseId: 3, status: 'pending' });
    await databaseBuilder.commit();

    // when
    await handle({});

    // then
    expect(await findRemainingCertificationCourseIds()).to.deep.equal([2]);
    expect(await knex('certification_results').pluck('status')).to.deep.equal(['validated']);
    expect(await knex('certification_competence_results').pluck('competenceId')).to.deep.equal(['competenceABC123']);
    expect(infoLogs()).to.deep.equal(['Batch from 1 to 3 done', 'Script finished. Number of items processed : 2']);
  });

  it('does not persist any change when dryRun is true', async function () {
    // given
    buildResult({ certificationCourseId: 1, status: 'pending' });
    await databaseBuilder.commit();

    // when
    await handle({ dryRun: true });

    // then
    expect(await findRemainingCertificationCourseIds()).to.deep.equal([1]);
    expect(infoLogs()).to.deep.equal(['Batch from 1 to 1 done', 'Script finished. Number of items processed : 1']);
  });

  it('scans by chunks of certification course ids, including empty chunks, from startId to endId', async function () {
    // given
    buildResult({ certificationCourseId: 1, status: 'pending' });
    buildResult({ certificationCourseId: 2, status: 'pending' });
    buildResult({ certificationCourseId: 9, status: 'pending' });
    buildResult({ certificationCourseId: 10, status: 'pending' });
    await databaseBuilder.commit();

    // when
    await handle({ startId: 2, endId: 9, chunkSize: 3 });

    // then
    expect(await findRemainingCertificationCourseIds()).to.deep.equal([1, 10]);
    expect(infoLogs()).to.deep.equal([
      'Batch from 2 to 4 done',
      'Batch from 5 to 7 done',
      'Batch from 8 to 9 done',
      'Script finished. Number of items processed : 2',
    ]);
    expect(sleep.args).to.deep.equal([[5], [5], [5]]);
  });

  it('does not process rows created during the run', async function () {
    // given
    buildResult({ certificationCourseId: 1, status: 'pending' });
    await databaseBuilder.commit();
    sleep.onFirstCall().callsFake(async () => {
      buildResult({ certificationCourseId: 4, status: 'pending' });
      await databaseBuilder.commit();
    });

    // when
    await handle({ chunkSize: 3 });

    // then
    expect(await findRemainingCertificationCourseIds()).to.deep.equal([4]);
  });

  it('stops on the first error, rolls back the failing chunk and keeps the previous ones', async function () {
    // given
    buildResult({ certificationCourseId: 1, status: 'pending' });
    buildResult({ certificationCourseId: 4, status: 'pending' });
    await databaseBuilder.commit();
    await knex.raw(
      `CREATE FUNCTION fail_on_delete() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'boom'; END $$ LANGUAGE plpgsql;
       CREATE TRIGGER fail_on_delete BEFORE DELETE ON user_certification_results
       FOR EACH ROW WHEN (OLD."certificationCourseId" = 4) EXECUTE FUNCTION fail_on_delete();`,
    );

    try {
      // when
      const error = await catchErr(handle)({ chunkSize: 3 });

      // then
      expect(error).to.be.instanceOf(Error);
      expect(await findRemainingCertificationCourseIds()).to.deep.equal([4]);
      expect(logger.error.firstCall.args[0]).to.match(/^An error happened in batch 4 - 4 : /);
      expect(infoLogs()).to.deep.equal([
        'Batch from 1 to 3 done',
        'Script interrupted. Number of items processed so far : 1',
        'To resume, run the script again with --startId=4',
      ]);
    } finally {
      await knex.raw('DROP TRIGGER fail_on_delete ON user_certification_results; DROP FUNCTION fail_on_delete();');
    }
  });
});
