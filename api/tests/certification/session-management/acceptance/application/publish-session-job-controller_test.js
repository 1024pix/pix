import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationResultsBuildError } from '../../../../../src/certification/results/domain/errors.js';
import { PublishSessionJobController } from '../../../../../src/certification/session-management/application/publish-session-job-controller.js';
import { SendResultsToCleaPrescribersEventHandler } from '../../../../../src/certification/session-management/application/send-results-to-clea-prescribers.event-handler.js';
import { SendResultsToPrescribersEventHandler } from '../../../../../src/certification/session-management/application/send-results-to-prescribers.event-handler.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { AssessmentResult } from '../../../../../src/shared/domain/models/AssessmentResult.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Acceptance | Application | publish-session-job-controller', function () {
  describe('#handle', function () {
    it('should publish session and send session.published event', async function () {
      const user = databaseBuilder.factory.buildUser({ email: 'test@example.com' });
      const certificationCenter = databaseBuilder.factory.buildCertificationCenter();
      databaseBuilder.factory.buildCertificationCenterMembership({
        userId: user.id,
        isReferer: true,
        certificationCenterId: certificationCenter.id,
      });

      const session = databaseBuilder.factory.buildSession({
        finalizedAt: new Date('2020-01-01'),
        certificationCenterId: certificationCenter.id,
        publishedAt: null,
      });

      databaseBuilder.factory.buildFinalizedSession({
        sessionId: session.id,
        finalizedAt: session.finalizedAt,
        publishedAt: null,
      });

      const candidate = databaseBuilder.factory.buildCertificationCandidate({
        sessionId: session.id,
      });

      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId: session.id,
      });

      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        userId: candidate.userId,
      });

      const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
        assessmentId: assessment.id,
        certificationCourseId: certificationCourse.id,
        status: AssessmentResult.status.VALIDATED,
      });

      databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
        certificationCourseId: certificationCourse.id,
        lastAssessmentResultId: assessmentResult.id,
      });

      await databaseBuilder.commit();
      const publishedAt = new Date(2026, 3, 23, 10, 46, 21);
      sinon.useFakeTimers({ now: publishedAt, toFake: ['Date'] });

      const jobController = new PublishSessionJobController();
      const data = { sessionId: session.id };
      await jobController.handle({ data });

      // job data is stored as JSON by pg-boss, so dates come back as ISO strings
      const payload = { sessionId: session.id, publishedAt: publishedAt.toISOString() };

      const [finalizedSession] = await knex('finalized-sessions').where({ sessionId: session.id });
      expect(finalizedSession.publishedAt).to.deep.equal(publishedAt);

      const [certificationCourseToCheck] = await knex('certification-courses').where({ id: certificationCourse.id });
      expect(certificationCourseToCheck.isPublished).to.be.true;
      expect(certificationCourseToCheck.updatedAt).to.deep.equal(publishedAt);

      const [sessionToCheck] = await knex('sessions').where({ id: session.id });
      expect(sessionToCheck.publishedAt).to.deep.equal(publishedAt);

      const cleaHandler = new SendResultsToCleaPrescribersEventHandler();
      // withEventPayload also asserts that exactly one job was performed
      await expect(cleaHandler.jobName).to.have.been.performed.withEventPayload(payload);
      const prescriberHandler = new SendResultsToPrescribersEventHandler();
      await expect(prescriberHandler.jobName).to.have.been.performed.withEventPayload(payload);
    });

    it('should not publish anything when a certification result cannot be built', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession({ finalizedAt: new Date('2020-01-01') }).id;
      databaseBuilder.factory.buildFinalizedSession({ sessionId, publishedAt: null });
      const validCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, isPublished: false }).id;
      databaseBuilder.factory.buildAssessmentResult.last({
        certificationCourseId: validCourseId,
        status: AssessmentResult.status.VALIDATED,
      });
      const cleaCourseWithoutCleaResultId = databaseBuilder.factory.buildCertificationCourse({
        sessionId,
        isPublished: false,
        framework: Frameworks.CLEA,
      }).id;
      databaseBuilder.factory.buildAssessmentResult.last({
        certificationCourseId: cleaCourseWithoutCleaResultId,
        status: AssessmentResult.status.VALIDATED,
      });
      await databaseBuilder.commit();

      // when
      const error = await catchErr((data) => new PublishSessionJobController().handle({ data }))({ sessionId });

      // then
      expect(error).to.be.instanceOf(CertificationResultsBuildError);
      expect(error.message).to.contain(`${cleaCourseWithoutCleaResultId} (results: `);
      const [finalizedSession] = await knex('finalized-sessions').where({ sessionId });
      expect(finalizedSession.publishedAt).to.be.null;
      const [session] = await knex('sessions').where({ id: sessionId });
      expect(session.publishedAt).to.be.null;
      expect(await knex('certification-courses').where({ sessionId }).pluck('isPublished')).to.deep.equal([
        false,
        false,
      ]);
      expect(await knex('user_certification_results')).to.be.empty;
      expect(await knex('certification_results')).to.be.empty;
      await expect(new SendResultsToCleaPrescribersEventHandler().jobName).to.have.been.performed.withJobsCount(0);
      await expect(new SendResultsToPrescribersEventHandler().jobName).to.have.been.performed.withJobsCount(0);
    });
  });
});
