import { expect } from 'chai';
import sinon from 'sinon';

import { SendSessionCertificatesToCpfEventHandler } from '../../../../../../src/certification/cpf/application/jobs/send-session-certificates-to-cpf.event-handler.ts';
import { SessionPublishedEvent } from '../../../../../../src/shared/domain/events/SessionPublishedEvent.ts';
import { featureToggles } from '../../../../../../src/shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { sftpClient } from '../../../../../../src/shared/infrastructure/utils/sftp/sftp-client.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const JOB_ID = '6e3c7378-1110-497a-0110-dc405f903ed9';

describe('Certification | CPF | Integration | Application | Jobs | send-session-certificates-to-cpf', function () {
  it('listens to the session publication event', function () {
    // when
    const handler = new SendSessionCertificatesToCpfEventHandler();

    // then
    expect(handler.eventName).to.equal(SessionPublishedEvent.eventName);
  });

  describe('#handle', function () {
    let sessionId: number;
    let validResultId: string;
    let invalidResultId: string;

    beforeEach(async function () {
      sinon.stub(logger, 'info');
      sinon.stub(sftpClient, 'uploadFile').resolves();
      await featureToggles.set('sendCertificatesToCpf', true);
      sessionId = databaseBuilder.factory.buildSession().id;
      validResultId = buildResultInSession(sessionId, { status: 'validated', lastName: 'Summers' });
      invalidResultId = buildResultInSession(sessionId, { status: 'validated', lastName: 'Summers2' });
      buildResultInSession(sessionId, { status: 'rejected' });
      await databaseBuilder.commit();
    });

    it('uploads the XML file of the session on the CPF SFTP server', async function () {
      // given
      const event = new SessionPublishedEvent({ sessionId, publishedAt: new Date('2026-11-15T09:00:00Z') });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      await handler.handle({ data: event.payload, jobId: JOB_ID });

      // then
      expect(sftpClient.uploadFile).to.have.been.calledOnceWith({
        connection: { host: 'sftp.cpf.test', port: 2222, username: 'pix', privateKey: 'private-key' },
        content: sinon.match(`<cpf:idFlux>${JOB_ID}</cpf:idFlux>`),
        remotePath: `/depot/EXTPC5GIPPICS_${JOB_ID}_20261115090000.xml`,
      });
    });

    it('logs the summary of the certifications sent to the CPF', async function () {
      // given
      const event = new SessionPublishedEvent({ sessionId, publishedAt: new Date('2026-11-15T09:00:00Z') });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      await handler.handle({ data: event.payload, jobId: JOB_ID });

      // then
      expect(logger.info).to.have.been.calledOnceWithExactly(
        {
          event: 'cpf-sending',
          sessionId,
          idFlux: JOB_ID,
          publishedCount: 3,
          outOfScopeCount: 1,
          declaredCount: 1,
          excludedResults: [
            {
              certificationResultId: invalidResultId,
              reasons: ["nomNaissance: Invalid string: must match pattern /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/"],
            },
          ],
          remotePath: `/depot/EXTPC5GIPPICS_${JOB_ID}_20261115090000.xml`,
        },
        'Certifications of the session sent to the CPF',
      );
    });

    it('records which certifications were sent and which were excluded', async function () {
      // given
      const event = new SessionPublishedEvent({ sessionId, publishedAt: new Date('2026-11-15T09:00:00Z') });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      await handler.handle({ data: event.payload, jobId: JOB_ID });

      // then
      const sendings = (await knex('cpf_sendings').select(
        'certificationResultId',
        'status',
        'idFlux',
        'exclusionReasons',
      )) as unknown[];
      expect(sendings).to.have.deep.members([
        { certificationResultId: validResultId, status: 'sent', idFlux: JOB_ID, exclusionReasons: null },
        {
          certificationResultId: invalidResultId,
          status: 'excluded',
          idFlux: null,
          exclusionReasons: ["nomNaissance: Invalid string: must match pattern /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/"],
        },
      ]);
    });

    it('records nothing when the upload fails, so that the job can be retried', async function () {
      // given
      const uploadError = new Error('SFTP server unavailable');
      (sftpClient.uploadFile as sinon.SinonStub).rejects(uploadError);
      const event = new SessionPublishedEvent({ sessionId, publishedAt: new Date('2026-11-15T09:00:00Z') });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      const error = await catchErr(() => handler.handle({ data: event.payload, jobId: JOB_ID }))();

      // then
      expect(error).to.equal(uploadError);
      expect(await knex('cpf_sendings')).to.have.lengthOf(0);
    });

    it('uploads no XML when the session has no result to declare', async function () {
      // given
      const sessionWithoutDeclarableResultId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(sessionWithoutDeclarableResultId, { status: 'rejected' });
      await databaseBuilder.commit();
      const event = new SessionPublishedEvent({
        sessionId: sessionWithoutDeclarableResultId,
        publishedAt: new Date('2026-11-15T09:00:00Z'),
      });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      await handler.handle({ data: event.payload, jobId: JOB_ID });

      // then
      expect(logger.info).to.have.been.calledOnceWithExactly(
        {
          event: 'cpf-sending',
          sessionId: sessionWithoutDeclarableResultId,
          idFlux: JOB_ID,
          publishedCount: 1,
          outOfScopeCount: 1,
          declaredCount: 0,
          excludedResults: [],
          remotePath: null,
        },
        'Certifications of the session sent to the CPF',
      );
      expect(sftpClient.uploadFile).to.have.callCount(0);
    });

    it('records the excluded certifications without uploading any XML when none can be declared', async function () {
      // given
      const sessionWithOnlyExcludedResultId = databaseBuilder.factory.buildSession().id;
      const excludedResultId = buildResultInSession(sessionWithOnlyExcludedResultId, {
        status: 'validated',
        lastName: 'Summers2',
      });
      await databaseBuilder.commit();
      const event = new SessionPublishedEvent({
        sessionId: sessionWithOnlyExcludedResultId,
        publishedAt: new Date('2026-11-15T09:00:00Z'),
      });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      await handler.handle({ data: event.payload, jobId: JOB_ID });

      // then
      expect(sftpClient.uploadFile).to.have.callCount(0);
      const sendings = (await knex('cpf_sendings').select('certificationResultId', 'status')) as unknown[];
      expect(sendings).to.deep.equal([{ certificationResultId: excludedResultId, status: 'excluded' }]);
    });

    it('does nothing when the feature is disabled', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', false);
      const event = new SessionPublishedEvent({ sessionId, publishedAt: new Date('2026-11-15T09:00:00Z') });

      // when
      const handler = new SendSessionCertificatesToCpfEventHandler();
      await handler.handle({ data: event.payload, jobId: JOB_ID });

      // then
      expect(logger.info).to.have.callCount(0);
      expect(sftpClient.uploadFile).to.have.callCount(0);
      expect(await knex('cpf_sendings')).to.have.lengthOf(0);
    });
  });
});

function buildResultInSession(sessionId: number, certificationResultAttributes: Record<string, unknown>) {
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    birthINSEECode: '75115',
    pixScore: 450,
    startedAt: new Date('2026-11-01T09:00:00Z'),
    deliveredAt: new Date('2026-11-15T09:00:00Z'),
    ...certificationResultAttributes,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId: certificationCourse.userId,
    sessionId,
    certificationCourseId: certificationCourse.id,
  });
  return certificationResultId;
}
