import { randomUUID } from 'node:crypto';

import { expect } from 'chai';
import type { Knex } from 'knex';
import sinon, { type SinonStub } from 'sinon';

import { BackfillPendingCertificationResults } from '../../../../src/certification/scripts/backfill-pending-certification-results.ts';
import { AlgorithmEngineVersion } from '../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../src/certification/shared/domain/models/Frameworks.js';
import type { logger as defaultLogger } from '../../../../src/shared/infrastructure/utils/logger.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';
import { catchErr } from '../../../tooling/test-utils/error.ts';

const knexConn = knex as Knex;

describe('Certification | Scripts | Integration | BackfillPendingCertificationResults', function () {
  let script: BackfillPendingCertificationResults;
  let logger: { info: SinonStub; error: SinonStub };
  let sleep: SinonStub;
  let finalizedSessionId: number;

  beforeEach(function () {
    script = new BackfillPendingCertificationResults();
    logger = { info: sinon.stub(), error: sinon.stub() };
    sleep = sinon.stub().resolves();
    finalizedSessionId = buildSession({ finalizedAt: new Date('2026-01-02'), publishedAt: null });
  });

  it('saves a pending certification result for the given certification', async function () {
    // given
    buildCertification({ id: 1, sessionId: finalizedSessionId });
    await databaseBuilder.commit();

    // when
    await handle({});

    // then
    const certificationResults = await knexConn('certification_results').select(
      'id',
      'algorithmEngineVersion',
      'verificationCode',
      'certificationCenter',
      'status',
      'deliveredAt',
      'pixScore',
    );
    const userCertificationResults = await knexConn('user_certification_results').select(
      'certificationResultId',
      'certificationCourseId',
      'sessionId',
    );
    const [{ id: certificationResultId }] = certificationResults as Array<{ id: string }>;
    expect(certificationResults).to.deep.equal([
      {
        id: certificationResultId,
        algorithmEngineVersion: AlgorithmEngineVersion.V3,
        verificationCode: 'CODE_1',
        certificationCenter: 'Centre de certif',
        status: 'pending',
        deliveredAt: null,
        pixScore: null,
      },
    ]);
    expect(userCertificationResults).to.deep.equal([
      { certificationResultId, certificationCourseId: 1, sessionId: finalizedSessionId },
    ]);
    expect(await knexConn('certification_competence_results').select('*')).to.deep.equal([]);
  });

  context('dryRun', function () {
    it('does not persist anything when dryRun is true', async function () {
      // given
      buildCertification({ id: 1, sessionId: finalizedSessionId });
      buildCertification({ id: 4, sessionId: finalizedSessionId });
      await databaseBuilder.commit();

      // when
      await handle({ dryRun: true });

      // then
      expect(await findBackfilledCertificationCourseIds()).to.deep.equal([]);
      expect(infoLogs()).to.deep.equal([
        'Batch from 1 to 3 done',
        'Batch from 4 to 4 done',
        'Script finished. Number of certifications processed : 2, youpi',
      ]);
    });
  });

  context('eligible certifications', function () {
    it('only processes the V2 and V3 certifications of finalized and unpublished sessions, not yet backfilled', async function () {
      // given
      const publishedSessionId = buildSession({
        finalizedAt: new Date('2026-01-02'),
        publishedAt: new Date('2026-01-03'),
      });
      const notFinalizedSessionId = buildSession({ finalizedAt: null, publishedAt: null });
      buildCertification({ id: 1, sessionId: finalizedSessionId, version: AlgorithmEngineVersion.V2 });
      buildCertification({ id: 2, sessionId: finalizedSessionId, version: AlgorithmEngineVersion.V3 });
      buildCertification({ id: 3, sessionId: finalizedSessionId, version: AlgorithmEngineVersion.V1 });
      buildCertification({ id: 4, sessionId: publishedSessionId });
      buildCertification({ id: 5, sessionId: notFinalizedSessionId });
      const { userId } = buildCertification({ id: 6, sessionId: finalizedSessionId });
      const alreadyBackfilledResultId = databaseBuilder.factory.buildCertificationResult().id;
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: alreadyBackfilledResultId,
        userId,
        sessionId: finalizedSessionId,
        certificationCourseId: 6,
      });
      await databaseBuilder.commit();

      // when
      await handle({});

      // then
      expect(await findBackfilledCertificationCourseIds()).to.deep.equal([1, 2, 6]);
      const linkedCertificationResultIds = await knexConn<{
        certificationResultId: string;
        certificationCourseId: number;
      }>('user_certification_results')
        .pluck('certificationResultId')
        .where({ certificationCourseId: 6 });
      expect(linkedCertificationResultIds).to.deep.equal([alreadyBackfilledResultId]);
    });
  });

  context('chunks', function () {
    it('scans the certifications by chunks of ids, including chunks without any certification', async function () {
      // given
      [1, 2, 10].forEach((id) => buildCertification({ id, sessionId: finalizedSessionId }));
      await databaseBuilder.commit();

      // when
      await handle({ chunkSize: 3 });

      // then
      expect(await findBackfilledCertificationCourseIds()).to.deep.equal([1, 2, 10]);
      expect(infoLogs()).to.deep.equal([
        'Batch from 1 to 3 done',
        'Batch from 4 to 6 done',
        'Batch from 7 to 9 done',
        'Batch from 10 to 10 done',
        'Script finished. Number of certifications processed : 3, youpi',
      ]);
    });

    it('processes the certifications between startId and endId, both included', async function () {
      // given
      [1, 2, 3, 4, 5, 6].forEach((id) => buildCertification({ id, sessionId: finalizedSessionId }));
      await databaseBuilder.commit();

      // when
      await handle({ startId: 2, endId: 5, chunkSize: 3 });

      // then
      expect(await findBackfilledCertificationCourseIds()).to.deep.equal([2, 3, 4, 5]);
      expect(infoLogs()).to.deep.equal([
        'Batch from 2 to 4 done',
        'Batch from 5 to 5 done',
        'Script finished. Number of certifications processed : 4, youpi',
      ]);
    });

    it('waits for the throttle delay after each chunk', async function () {
      // given
      [1, 2, 3, 4].forEach((id) => buildCertification({ id, sessionId: finalizedSessionId }));
      await databaseBuilder.commit();

      // when
      await handle({ chunkSize: 2, throttleDelay: 42 });

      // then
      expect(sleep.args).to.deep.equal([[42], [42]]);
    });
  });

  context('when a pending certification result is invalid', function () {
    it('stops, while persisting previous chunks', async function () {
      // given
      [1, 2, 3].forEach((id) => buildCertification({ id, sessionId: finalizedSessionId }));
      buildCertification({ id: 4, sessionId: finalizedSessionId, verificationCode: null });
      await databaseBuilder.commit();

      // when
      const error = await catchErr(handle)({ chunkSize: 2 });

      // then
      expect(error.message).to.match(/^Errors encountered when generating pending certification results: \{"4":/);
      expect(await findBackfilledCertificationCourseIds()).to.deep.equal([1, 2]);
      expect(infoLogs()).to.deep.equal([
        'Batch from 1 to 2 done',
        'Script interrupted. Number of certifications processed so far : 2',
        'To resume, run the script again with --startId=3',
      ]);
    });
  });

  function handle(
    options: Partial<{ dryRun: boolean; throttleDelay: number; chunkSize: number; startId: number; endId: number }>,
  ) {
    return script.handle({
      command: '',
      logger: logger as unknown as typeof defaultLogger,
      options: {
        dryRun: false,
        throttleDelay: 5,
        startId: 1,
        chunkSize: 3,
        ...options,
      },
      dependencies: { sleep, uuidGenerator: randomUUID },
    });
  }

  function infoLogs(): string[] {
    return (logger.info.args as string[][]).map(([message]) => message).slice(1);
  }
});

function buildSession({ finalizedAt, publishedAt }: { finalizedAt: Date | null; publishedAt: Date | null }): number {
  return databaseBuilder.factory.buildSession({
    certificationCenterId: null,
    certificationCenter: 'Centre de certif',
    finalizedAt,
    publishedAt,
  }).id;
}

function buildCertification({
  id,
  sessionId,
  version = AlgorithmEngineVersion.V3,
  verificationCode = `CODE_${id}`,
}: {
  id: number;
  sessionId: number;
  version?: number;
  verificationCode?: string | null;
}): { userId: number } {
  return databaseBuilder.factory.buildCertificationCourse({
    id,
    sessionId,
    version,
    isPublished: false,
    framework: Frameworks.CORE,
    verificationCode,
  });
}

async function findBackfilledCertificationCourseIds(): Promise<number[]> {
  return knexConn<{ certificationCourseId: number }>('user_certification_results')
    .pluck('certificationCourseId')
    .orderBy('certificationCourseId');
}
