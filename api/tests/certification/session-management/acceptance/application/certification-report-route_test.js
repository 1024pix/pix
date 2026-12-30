import { expect } from 'chai';

import { databaseBuilder, knex } from '../../../../tooling/databases.js';
import { getServer } from '../../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../../tooling/test-utils/http-server.js';

describe('Certification | Session Management | Acceptance | Application | Routes | certification-report', function () {
  let server, certificationCourseId, userId, sessionId, certificationCenterId;

  beforeEach(async function () {
    server = await getServer();
    userId = databaseBuilder.factory.buildUser().id;
    databaseBuilder.factory.buildIssueReportCategory({ name: 'FRAUD' });
    ({ id: sessionId, certificationCenterId } = databaseBuilder.factory.buildSession());
    databaseBuilder.factory.buildCertificationCenterMembership({ userId, certificationCenterId });
    certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
      sessionId,
      isPublished: false,
      maxReachableLevelOnCertificationDate: 3,
    }).id;
    databaseBuilder.factory.buildAssessment({ certificationCourseId });

    return databaseBuilder.commit();
  });

  describe('POST /api/certification-reports/{certificationCourseId}/certification-issue-reports', function () {
    it('should return 201 HTTP status code', async function () {
      // given
      const request = {
        method: 'POST',
        url: `/api/certification-reports/${certificationCourseId}/certification-issue-reports`,
        payload: {
          data: {
            attributes: {
              category: 'FRAUD',
              description: 'Houston nous avons un problème',
            },
            relationships: {
              'certification-report': {
                data: {
                  type: 'certification-reports',
                  id: 'CertificationReport:103836',
                },
              },
            },
            type: 'certification-issue-reports',
          },
        },
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      };
      await databaseBuilder.commit();

      // when
      const response = await server.inject(request);

      // then
      expect(response.statusCode).to.equal(201);
      expect(response.result.data.type).to.equal('certification-issue-reports');
      expect(response.result.data.attributes.category).to.equal('FRAUD');
      expect(response.result.data.attributes.description).to.equal('Houston nous avons un problème');
    });

    it('should return 409 HTTP status code and save nothing when the session is finalized', async function () {
      // given
      const finalizedSessionId = databaseBuilder.factory.buildSession({
        certificationCenterId,
        finalizedAt: new Date('2026-01-01'),
      }).id;
      const finalizedCertificationCourseId = databaseBuilder.factory.buildCertificationCourse({
        sessionId: finalizedSessionId,
      }).id;
      databaseBuilder.factory.buildAssessment({ certificationCourseId: finalizedCertificationCourseId });
      await databaseBuilder.commit();

      // when
      const response = await server.inject({
        method: 'POST',
        url: `/api/certification-reports/${finalizedCertificationCourseId}/certification-issue-reports`,
        payload: { data: { attributes: { category: 'FRAUD' }, type: 'certification-issue-reports' } },
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      });

      // then
      expect(response.statusCode).to.equal(409);
      expect(response.result.errors[0].code).to.equal('SESSION_ALREADY_FINALIZED');
      const issueReports = await knex('certification-issue-reports').where({
        certificationCourseId: finalizedCertificationCourseId,
      });
      expect(issueReports).to.be.empty;
    });
  });
});
