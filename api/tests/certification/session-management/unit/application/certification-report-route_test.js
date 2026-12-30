import { expect } from 'chai';
import sinon from 'sinon';

import { certificationReportController } from '../../../../../src/certification/session-management/application/certification-report-controller.js';
import { certificationReportRoute as moduleUnderTest } from '../../../../../src/certification/session-management/application/certification-report-route.js';
import { sessionManagementSecurityPreHandlers } from '../../../../../src/certification/session-management/application/security-pre-handlers.js';
import { HttpTestServer } from '../../../../tooling/server/http-test-server.js';

describe('Certification | Session Management | Unit | Application | Routes | Certification Report', function () {
  describe('POST /api/certification-reports/{certificationCourseId}/certification-issue-reports', function () {
    it('should return a 200', async function () {
      // given
      sinon
        .stub(
          sessionManagementSecurityPreHandlers,
          'checkUserIsMemberOfCertificationCenterSessionFromCertificationCourseId',
        )
        .callsFake((request, h) => h.response(true));
      sinon.stub(certificationReportController, 'saveCertificationIssueReport').returns('ok');
      const httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);

      // when
      const response = await httpTestServer.request('POST', '/api/certification-reports/1/certification-issue-reports');

      // then
      expect(response.statusCode).to.equal(200);
    });

    context(
      'when the prehandler checkUserIsMemberOfCertificationCenterSessionFromCertificationCourseId respond a 403',
      function () {
        it('should return a 403', async function () {
          // given
          sinon
            .stub(
              sessionManagementSecurityPreHandlers,
              'checkUserIsMemberOfCertificationCenterSessionFromCertificationCourseId',
            )
            .callsFake((request, h) =>
              h
                .response({ errors: new Error('forbidden') })
                .code(403)
                .takeover(),
            );

          const httpTestServer = new HttpTestServer();
          await httpTestServer.register(moduleUnderTest);

          // when
          const response = await httpTestServer.request(
            'POST',
            '/api/certification-reports/1/certification-issue-reports',
          );

          // then
          expect(response.statusCode).to.equal(403);
        });
      },
    );
  });
});
