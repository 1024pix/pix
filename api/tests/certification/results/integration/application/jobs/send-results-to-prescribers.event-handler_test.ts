import { expect } from 'chai';
import type { Knex } from 'knex';
import sinon from 'sinon';

import { SendResultsToPrescribersEventHandler } from '../../../../../../src/certification/results/application/jobs/send-results-to-prescribers.event-handler.ts';
import { SessionPublishedEvent } from '../../../../../../src/shared/domain/events/SessionPublishedEvent.ts';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../../src/shared/infrastructure/execution-context-manager.js';
import { mailer } from '../../../../../../src/shared/mail/infrastructure/services/mailer.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

describe('Certification | Results | Integration | Application | Jobs | send-results-to-prescribers', function () {
  const knexConn = knex as Knex;

  it('listens to the session published event on its own queue', function () {
    // when
    const handler = new SendResultsToPrescribersEventHandler();

    // then
    expect(handler.jobName).to.equal('session-published.prescriber.event-queue');
    expect(handler.eventName).to.equal(SessionPublishedEvent.eventName);
  });

  describe('#handle', function () {
    it('sends the results link to the result recipients, flags the results as sent and adds the session id as correlation info', async function () {
      // given
      const publishedAt = new Date('2026-01-15T10:00:00Z');
      const sessionId = databaseBuilder.factory.buildSession({ publishedAt, resultsSentToPrescriberAt: null }).id;
      const candidate = databaseBuilder.factory.buildCertificationCandidate({
        sessionId,
        resultRecipientEmail: 'prescripteur@example.net',
      });
      const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
        sessionId,
        candidateId: candidate.id,
        userId: candidate.userId,
      }).id;
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: databaseBuilder.factory.buildCertificationResult().id,
        userId: candidate.userId,
        sessionId,
        certificationCourseId,
      });
      await databaseBuilder.commit();
      const sendEmail = sinon.spy(mailer, 'sendEmail');
      const event = new SessionPublishedEvent({ sessionId, publishedAt });

      // when
      let correlationMetadata: unknown;
      await executeInContext({}, async () => {
        await new SendResultsToPrescribersEventHandler().handle({ data: event.payload });
        correlationMetadata = getInContext(CORRELATION_METADATA, null);
      });

      // then
      expect(sendEmail).to.have.callCount(1);
      expect(sendEmail.firstCall.args[0]).to.include({
        to: 'prescripteur@example.net',
        template: mailer.certificationResultTemplateId as string,
      });
      const session = await knexConn('sessions').select('resultsSentToPrescriberAt').where({ id: sessionId }).first<{
        resultsSentToPrescriberAt: Date | null;
      }>();
      expect(session.resultsSentToPrescriberAt).to.deep.equal(publishedAt);
      expect(correlationMetadata).to.deep.equal({ sessionId });
    });
  });
});
