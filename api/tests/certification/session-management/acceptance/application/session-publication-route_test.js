import { expect } from 'chai';
import sinon from 'sinon';

import { PublishSessionJobController } from '../../../../../src/certification/session-management/application/publish-session-job-controller.js';
import { status } from '../../../../../src/shared/domain/models/AssessmentResult.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Certification | Session-Management | Acceptance | Application | Routes | session-publication', function () {
  describe('PATCH /api/admin/sessions/:id/publish', function () {
    let server;
    const options = { method: 'PATCH' };
    let userId;
    const now = new Date('2024-04-05T03:04:05Z');

    beforeEach(async function () {
      server = await getServer();
      sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    context('when user does not have the role Super Admin', function () {
      beforeEach(function () {
        userId = databaseBuilder.factory.buildUser().id;
        return databaseBuilder.commit();
      });

      it('should return a 403 error code', async function () {
        // given
        options.url = '/api/admin/sessions/1/publish';
        options.headers = generateAuthenticatedUserRequestHeaders({ userId });

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(403);
      });
    });

    context('when user has role Super Admin', function () {
      beforeEach(function () {
        // given
        userId = databaseBuilder.factory.buildUser.withRole().id;
        options.headers = generateAuthenticatedUserRequestHeaders({ userId });
        return databaseBuilder.commit();
      });

      context('when the session id has an invalid format', function () {
        it('should return a 400 error code', async function () {
          // given
          options.url = '/api/admin/sessions/any/publish';

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(400);
        });
      });

      context('when the session does not exist', function () {
        it('should return a 404 error code', async function () {
          // given
          options.url = '/api/admin/sessions/1/publish';

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(404);
        });
      });

      context('when the session exists', function () {
        context('when the certification course contains challenges', function () {
          it('should return a 204 status code and post publishSession job', async function () {
            const sessionId = databaseBuilder.factory.buildSession({ publishedAt: null }).id;
            databaseBuilder.factory.buildFinalizedSession({ sessionId });
            options.url = `/api/admin/sessions/${sessionId}/publish`;
            const certificationId = databaseBuilder.factory.buildCertificationCourse({
              sessionId,
              isPublished: false,
            }).id;
            databaseBuilder.factory.buildAssessmentResult.last({
              certificationCourseId: certificationId,
              status: status.VALIDATED,
            });

            await databaseBuilder.commit();
            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(204);

            const handler = new PublishSessionJobController();
            await expect(handler.jobName).to.have.been.performed.withJobsCount(1);
          });
        });

        context('when the certification course does not contain challenges', function () {
          it('should return a 204 status code', async function () {
            const sessionId = databaseBuilder.factory.buildSession({ publishedAt: null }).id;
            databaseBuilder.factory.buildFinalizedSession({ sessionId });
            options.url = `/api/admin/sessions/${sessionId}/publish`;
            const certificationId = databaseBuilder.factory.buildCertificationCourse({
              sessionId,
              isPublished: false,
            }).id;
            databaseBuilder.factory.buildAssessmentResult.last({
              certificationCourseId: certificationId,
              status: status.REJECTED,
            });

            await databaseBuilder.commit();
            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(204);
          });
        });
      });
    });
  });

  describe('PATCH /api/admin/sessions/:id/unpublish', function () {
    let server;
    const options = { method: 'PATCH' };
    let userId;

    beforeEach(async function () {
      server = await getServer();
    });

    context('when user does not have the role Super Admin', function () {
      beforeEach(function () {
        userId = databaseBuilder.factory.buildUser().id;
        return databaseBuilder.commit();
      });

      it('should return a 403 error code', async function () {
        // given
        options.url = '/api/admin/sessions/1/unpublish';
        options.headers = generateAuthenticatedUserRequestHeaders({ userId });

        // when
        const response = await server.inject(options);

        // then
        expect(response.statusCode).to.equal(403);
      });
    });

    context('when user has role Super Admin', function () {
      beforeEach(function () {
        // given
        userId = databaseBuilder.factory.buildUser.withRole().id;
        options.headers = generateAuthenticatedUserRequestHeaders({ userId });
        return databaseBuilder.commit();
      });

      context('when the session id has an invalid format', function () {
        it('should return a 400 error code', async function () {
          // given
          options.url = '/api/admin/sessions/any/unpublish';

          // when
          const response = await server.inject(options);

          // then
          expect(response.statusCode).to.equal(400);
        });
      });

      context('when the session id is a number', function () {
        context('when the session does not exist', function () {
          it('should return a 404 error code', async function () {
            // given
            options.url = '/api/admin/sessions/1/unpublish';

            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(404);
          });
        });

        context('when the session exists', function () {
          let sessionId;
          let certificationId;
          let certificationResultId;
          const date = new Date('2000-01-01T10:00:00Z');

          beforeEach(function () {
            sessionId = databaseBuilder.factory.buildSession({ publishedAt: date }).id;
            databaseBuilder.factory.buildFinalizedSession({ sessionId, publishedAt: date });
            options.url = `/api/admin/sessions/${sessionId}/unpublish`;
            const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
              sessionId,
              isPublished: true,
            });
            certificationId = certificationCourse.id;
            certificationResultId = databaseBuilder.factory.buildCertificationResult({ status: 'validated' }).id;
            databaseBuilder.factory.buildUserCertificationResult({
              certificationResultId,
              userId: certificationCourse.userId,
              sessionId,
              certificationCourseId: certificationId,
            });

            return databaseBuilder.commit();
          });

          it('should return a 200 status code', async function () {
            // when
            const response = await server.inject(options);

            // then
            expect(response.statusCode).to.equal(200);
          });

          it('should update the published information', async function () {
            // when
            await server.inject(options);

            // then
            const [session] = await knex('sessions').where({ id: sessionId });
            const [certificationCourse] = await knex('certification-courses').where({ id: certificationId });
            expect(session.publishedAt).to.be.null;
            expect(certificationCourse.isPublished).to.be.false;
            expect(
              await knex('user_certification_results').where({ sessionId }).pluck('certificationResultId'),
            ).to.deep.equal([certificationResultId]);
            expect(await knex('certification_results').select('id', 'status', 'pixScore')).to.deep.equal([
              { id: certificationResultId, status: 'pending', pixScore: null },
            ]);
            expect(await knex('certification_competence_results')).to.be.empty;
          });
        });
      });
    });
  });
});
