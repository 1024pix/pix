import { expect } from 'chai';
import sinon from 'sinon';

import { SendSessionCertificatesToCpfEventHandler } from '../../../../../../src/certification/cpf/application/jobs/send-session-certificates-to-cpf.event-handler.ts';
import { SessionPublishedEvent } from '../../../../../../src/shared/domain/events/SessionPublishedEvent.ts';
import { featureToggles } from '../../../../../../src/shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { sftpClient } from '../../../../../../src/shared/infrastructure/utils/sftp/sftp-client.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';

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
    let invalidResultId: string;

    beforeEach(async function () {
      sinon.stub(logger, 'info');
      sinon.stub(sftpClient, 'uploadFile').resolves();
      sessionId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(sessionId, { status: 'validated', lastName: 'Summers' });
      invalidResultId = buildResultInSession(sessionId, { status: 'validated', lastName: 'Summers2' });
      buildResultInSession(sessionId, { status: 'rejected' });
      await databaseBuilder.commit();
    });

    it('uploads the XML file of the session on the CPF SFTP server', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', true);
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
      await featureToggles.set('sendCertificatesToCpf', true);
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

    it('uploads no XML when the session has no result to declare', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', true);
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
    });
  });
});

function buildResultInSession(sessionId: number, certificationResultAttributes: Record<string, unknown>) {
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    birthINSEECode: '75115',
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
