import { expect } from 'chai';
import sinon from 'sinon';

import { SendResultsToCleaPrescribersEventHandler } from '../../../../../../src/certification/session-management/application/send-results-to-clea-prescribers.event-handler.js';
import { mailService } from '../../../../../../src/certification/session-management/domain/services/mail-service.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Integration | Application | Send results to clea prescribers Event Handler ', function () {
  describe('#handle', function () {
    it('should send email', async function () {
      // given
      const publishedAt = new Date('2024-11-22');

      const referer = await databaseBuilder.factory.buildUser();
      const certificationCenter = await databaseBuilder.factory.buildCertificationCenter();
      await databaseBuilder.factory.buildCertificationCenterMembership({
        userId: referer.id,
        certificationCenterId: certificationCenter.id,
        isReferer: true,
      });

      const session = await databaseBuilder.factory.buildSession({
        certificationCenterId: certificationCenter.id,
        publishedAt,
      });
      await databaseBuilder.factory.buildFinalizedSession({ sessionId: session.id, publishedAt });
      buildCertificationResult({ sessionId: session.id, framework: Frameworks.CLEA, hasAcquiredClea: true });

      await databaseBuilder.commit();

      const sendNotificationToCertificationCenterRefererForCleaResultsEmailSpy = sinon.spy(
        mailService,
        'sendNotificationToCertificationCenterRefererForCleaResults',
      );

      // when
      const handler = new SendResultsToCleaPrescribersEventHandler();
      const data = {
        sessionId: session.id,
        publishedAt,
      };
      await handler.handle({ data });

      // then
      expect(sendNotificationToCertificationCenterRefererForCleaResultsEmailSpy).to.have.been.calledWithExactly({
        sessionId: session.id,
        email: referer.email,
        sessionDate: session.date,
      });
    });

    it('should not send email when there is no Clea certification', async function () {
      // given
      const publishedAt = new Date('2024-11-22');

      const referer = databaseBuilder.factory.buildUser();
      const certificationCenter = databaseBuilder.factory.buildCertificationCenter();
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: referer.id,
        certificationCenterId: certificationCenter.id,
        isReferer: true,
      });

      const session = await databaseBuilder.factory.buildSession({
        certificationCenterId: certificationCenter.id,
        publishedAt,
      });
      await databaseBuilder.factory.buildFinalizedSession({ sessionId: session.id, publishedAt });
      buildCertificationResult({ sessionId: session.id, framework: Frameworks.DROIT, hasAcquiredClea: null });

      await databaseBuilder.commit();

      const sendNotificationToCertificationCenterRefererForCleaResultsEmailSpy = sinon.spy(
        mailService,
        'sendNotificationToCertificationCenterRefererForCleaResults',
      );

      // when
      const handler = new SendResultsToCleaPrescribersEventHandler();
      const data = {
        sessionId: session.id,
        publishedAt,
      };
      await handler.handle({
        data,
      });

      // then
      expect(sendNotificationToCertificationCenterRefererForCleaResultsEmailSpy).to.have.not.been.called;
    });
  });
});

function buildCertificationResult({ sessionId, framework, hasAcquiredClea }) {
  const userId = databaseBuilder.factory.buildUser().id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, userId }).id;
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    framework,
    status: 'validated',
    hasAcquiredClea,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId,
    sessionId,
    certificationCourseId,
  });
}
