import { expect } from 'chai';
import sinon from 'sinon';

import { SendCleaResultsToReferersEventHandler } from '../../../../../../src/certification/results/application/jobs/send-clea-results-to-referers.event-handler.ts';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { SessionPublishedEvent } from '../../../../../../src/shared/domain/events/SessionPublishedEvent.ts';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../../src/shared/infrastructure/execution-context-manager.js';
import { mailer } from '../../../../../../src/shared/mail/infrastructure/services/mailer.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

const databaseFactory = databaseBuilder.factory as typeof databaseBuilder.factory & {
  buildUser: (data: { email: string }) => { id: number };
  buildCertificationCenterMembership: (data: { userId: number; certificationCenterId: number; isReferer: boolean }) => {
    id: number;
  };
};

describe('Certification | Results | Integration | Application | Jobs | send-clea-results-to-referers', function () {
  it('listens to the session published event on its own queue', function () {
    // when
    const handler = new SendCleaResultsToReferersEventHandler();

    // then
    expect(handler.jobName).to.equal('session-published.clea.event-queue');
    expect(handler.eventName).to.equal(SessionPublishedEvent.eventName);
  });

  describe('#handle', function () {
    it('notifies the referers of the certification center of the acquired CléA and adds the session id as correlation info', async function () {
      // given
      const publishedAt = new Date('2026-01-15T10:00:00Z');
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const refererId = databaseFactory.buildUser({ email: 'referent@example.net' }).id;
      databaseFactory.buildCertificationCenterMembership({ userId: refererId, certificationCenterId, isReferer: true });
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId, publishedAt }).id;
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId });
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: databaseBuilder.factory.buildCertificationResult({
          framework: Frameworks.CLEA,
          hasAcquiredClea: true,
        }).id,
        userId: certificationCourse.userId,
        sessionId,
        certificationCourseId: certificationCourse.id,
      });
      await databaseBuilder.commit();
      const sendEmail = sinon.spy(mailer, 'sendEmail');
      const event = new SessionPublishedEvent({ sessionId, publishedAt });

      // when
      let correlationMetadata: unknown;
      await executeInContext({}, async () => {
        await new SendCleaResultsToReferersEventHandler().handle({ data: event.payload });
        correlationMetadata = getInContext(CORRELATION_METADATA, null);
      });

      // then
      expect(sendEmail).to.have.callCount(1);
      expect(sendEmail.firstCall.args[0]).to.include({
        to: 'referent@example.net',
        template: mailer.acquiredCleaResultTemplateId as string,
      });
      expect(correlationMetadata).to.deep.equal({ sessionId });
    });
  });
});
