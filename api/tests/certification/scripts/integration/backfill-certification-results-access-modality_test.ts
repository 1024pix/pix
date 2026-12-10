import { expect } from 'chai';
import type { Knex } from 'knex';
import sinon, { type SinonStub } from 'sinon';

import { ACCESS_MODALITIES } from '../../../../src/certification/results/domain/constants.ts';
import { BackfillCertificationResultsAccessModality } from '../../../../src/certification/scripts/backfill-certification-results-access-modality.ts';
import { CERTIFICATION_CENTER_TYPES } from '../../../../src/shared/constants.js';
import type { logger as defaultLogger } from '../../../../src/shared/infrastructure/utils/logger.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';

const knexConn = knex as Knex;
const OLD_DATE = new Date('2020-01-01');

describe('Certification | Scripts | Integration | BackfillCertificationResultsAccessModality', function () {
  let script: BackfillCertificationResultsAccessModality;
  let logger: { info: SinonStub; error: SinonStub };
  let sleep: SinonStub;
  let scoSessionId: number;
  let supSessionId: number;

  beforeEach(function () {
    script = new BackfillCertificationResultsAccessModality();
    logger = { info: sinon.stub(), error: sinon.stub() };
    sleep = sinon.stub().resolves();
    scoSessionId = buildSession(CERTIFICATION_CENTER_TYPES.SCO);
    supSessionId = buildSession(CERTIFICATION_CENTER_TYPES.SUP);
  });

  it('fills the access modality of the certification results from the type of the certification center', async function () {
    // given
    const proSessionId = buildSession(CERTIFICATION_CENTER_TYPES.PRO);
    const sessionWithoutCenterId = buildSession(null);
    buildCertificationResult({ certificationCourseId: 1, sessionId: scoSessionId });
    buildCertificationResult({ certificationCourseId: 2, sessionId: supSessionId });
    buildCertificationResult({ certificationCourseId: 3, sessionId: proSessionId });
    buildCertificationResult({ certificationCourseId: 4, sessionId: sessionWithoutCenterId });
    await databaseBuilder.commit();

    // when
    await handle({});

    // then
    const certificationResults = await findCertificationResults();
    expect(
      certificationResults.map(({ certificationCourseId, accessModality }) => ({
        certificationCourseId,
        accessModality,
      })),
    ).to.deep.equal([
      { certificationCourseId: 1, accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE },
      { certificationCourseId: 2, accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE },
      { certificationCourseId: 3, accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE },
      { certificationCourseId: 4, accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE },
    ]);
    certificationResults.forEach(({ updatedAt }) => expect(updatedAt).to.be.above(OLD_DATE));
  });

  it('does not touch the certification results whose access modality is already filled', async function () {
    // given
    buildCertificationResult({
      certificationCourseId: 1,
      sessionId: scoSessionId,
      accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE,
    });
    buildCertificationResult({ certificationCourseId: 2, sessionId: scoSessionId });
    await databaseBuilder.commit();

    // when
    await handle({});

    // then
    const [alreadyFilled, backfilled] = await findCertificationResults();
    expect(alreadyFilled).to.include({ accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE });
    expect(alreadyFilled.updatedAt).to.deep.equal(OLD_DATE);
    expect(backfilled).to.include({ accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE });
    expect(infoLogs()).to.deep.equal([
      'Batch from 1 to 2 done',
      'Script finished. Number of certification results processed : 1, youpi',
    ]);
  });

  context('dryRun', function () {
    it('does not persist anything when dryRun is true', async function () {
      // given
      buildCertificationResult({ certificationCourseId: 1, sessionId: scoSessionId });
      buildCertificationResult({ certificationCourseId: 4, sessionId: supSessionId });
      await databaseBuilder.commit();

      // when
      await handle({ dryRun: true });

      // then
      const certificationResults = await findCertificationResults();
      expect(certificationResults.map(({ accessModality }) => accessModality)).to.deep.equal([null, null]);
      expect(infoLogs()).to.deep.equal([
        'Batch from 1 to 3 done',
        'Batch from 4 to 4 done',
        'Script finished. Number of certification results processed : 2, youpi',
      ]);
    });
  });

  context('chunks', function () {
    it('scans the certification results by chunks of certification course ids, including empty chunks', async function () {
      // given
      [1, 2, 10].forEach((certificationCourseId) =>
        buildCertificationResult({ certificationCourseId, sessionId: scoSessionId }),
      );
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
        'Script finished. Number of certification results processed : 3, youpi',
      ]);
    });

    it('processes the certification results between startId and endId, both included', async function () {
      // given
      [1, 2, 3, 4, 5, 6].forEach((certificationCourseId) =>
        buildCertificationResult({ certificationCourseId, sessionId: scoSessionId }),
      );
      await databaseBuilder.commit();

      // when
      await handle({ startId: 2, endId: 5, chunkSize: 3 });

      // then
      expect(await findBackfilledCertificationCourseIds()).to.deep.equal([2, 3, 4, 5]);
      expect(infoLogs()).to.deep.equal([
        'Batch from 2 to 4 done',
        'Batch from 5 to 5 done',
        'Script finished. Number of certification results processed : 4, youpi',
      ]);
    });

    it('waits for the throttle delay after each chunk', async function () {
      // given
      [1, 2, 3, 4].forEach((certificationCourseId) =>
        buildCertificationResult({ certificationCourseId, sessionId: scoSessionId }),
      );
      await databaseBuilder.commit();

      // when
      await handle({ chunkSize: 2, throttleDelay: 42 });

      // then
      expect(sleep.args).to.deep.equal([[42], [42]]);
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
      dependencies: { sleep },
    });
  }

  function infoLogs(): string[] {
    return (logger.info.args as string[][]).map(([message]) => message).slice(1);
  }
});

function buildSession(certificationCenterType: string | null): number {
  const certificationCenterId = certificationCenterType
    ? databaseBuilder.factory.buildCertificationCenter({ type: certificationCenterType }).id
    : null;
  return databaseBuilder.factory.buildSession({ certificationCenterId }).id;
}

function buildCertificationResult({
  certificationCourseId,
  sessionId,
  accessModality = null,
}: {
  certificationCourseId: number;
  sessionId: number;
  accessModality?: string | null;
}): void {
  const { userId } = databaseBuilder.factory.buildCertificationCourse({ id: certificationCourseId, sessionId });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    accessModality,
    updatedAt: OLD_DATE,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId,
    sessionId,
    certificationCourseId,
  });
}

async function findCertificationResults(): Promise<
  Array<{ certificationCourseId: number; accessModality: string | null; updatedAt: Date }>
> {
  return knexConn('certification_results')
    .select('user_certification_results.certificationCourseId', 'accessModality', 'certification_results.updatedAt')
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .orderBy('user_certification_results.certificationCourseId');
}

async function findBackfilledCertificationCourseIds(): Promise<number[]> {
  return knexConn('certification_results')
    .pluck('user_certification_results.certificationCourseId')
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .whereNotNull('certification_results.accessModality')
    .orderBy('user_certification_results.certificationCourseId');
}
