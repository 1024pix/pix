import { expect } from 'chai';
import sinon from 'sinon';

import { sessionForCertificationCenterController } from '../../../../../src/certification/session-management/application/session-for-certification-center-controller.ts';
import { sessionForCertificationCenterRoute as moduleUnderTest } from '../../../../../src/certification/session-management/application/session-for-certification-center-route.js';
import { authorization } from '../../../../../src/certification/shared/application/pre-handlers/authorization.js';
import { securityPreHandlers } from '../../../../../src/shared/application/security-pre-handlers.js';
import { HttpTestServer } from '../../../../tooling/server/http-test-server.js';

const validPayload = {
  data: {
    attributes: {
      address: '1 rue des lauriers',
      room: '2B',
      date: '2021-01-01',
      time: '14:00',
      examiner: 'Louise',
      description: 'coucou',
    },
  },
};

const sessionPaths = [
  { path: '/api/sessions/{sessionId}', url: (sessionId) => `/api/sessions/${sessionId}` },
  {
    path: '/api/sessions/{sessionId}/for-certification-center',
    url: (sessionId) => `/api/sessions/${sessionId}/for-certification-center`,
  },
];

describe('Certification | Session-management | Unit | Application | Routes | SessionForCertificationCenter', function () {
  sessionPaths.forEach(({ path, url }) => {
    describe(`GET ${path}`, function () {
      it('should exist', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').resolves(true);
        sinon.stub(sessionForCertificationCenterController, 'get').returns('ok');
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('GET', url(1));

        // then
        expect(response.statusCode).to.equal(200);
      });

      it('should return 400 when session id is invalid', async function () {
        // given
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('GET', url('salut'));

        // then
        expect(response.statusCode).to.equal(400);
      });

      it('should return 404 when user has no access to the session', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').callsFake((request, h) =>
          h
            .response({ errors: new Error('not found') })
            .code(404)
            .takeover(),
        );
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('GET', url(1));

        // then
        expect(response.statusCode).to.equal(404);
      });
    });

    describe(`PATCH ${path}`, function () {
      it('should exist', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').resolves(true);
        sinon.stub(sessionForCertificationCenterController, 'update').returns('ok');
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('PATCH', url(1), validPayload);

        // then
        expect(response.statusCode).to.equal(200);
      });

      it('should return 400 when session id is invalid', async function () {
        // given
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('PATCH', url(9999999999), validPayload);

        // then
        expect(response.statusCode).to.equal(400);
      });

      it('should return 400 when address is missing', async function () {
        // given
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);
        const payload = { data: { attributes: { ...validPayload.data.attributes, address: undefined } } };

        // when
        const response = await httpTestServer.request('PATCH', url(1), payload);

        // then
        expect(response.statusCode).to.equal(400);
      });

      it('should return 404 when user has no access to the session', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').callsFake((request, h) =>
          h
            .response({ errors: new Error('not found') })
            .code(404)
            .takeover(),
        );
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('PATCH', url(1), validPayload);

        // then
        expect(response.statusCode).to.equal(404);
      });
    });
  });

  describe('POST /api/certification-centers/{certificationCenterId}/sessions', function () {
    it('should exist', async function () {
      // given
      sinon
        .stub(securityPreHandlers, 'checkUserIsMemberOfCertificationCenter')
        .callsFake((request, h) => h.response(true));
      sinon.stub(sessionForCertificationCenterController, 'create').returns('ok');
      const httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);

      // when
      const response = await httpTestServer.request('POST', '/api/certification-centers/123/sessions', validPayload);

      // then
      expect(response.statusCode).to.equal(200);
    });

    it('should return 400 when certification center id is invalid', async function () {
      // given
      const httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);

      // when
      const response = await httpTestServer.request(
        'POST',
        '/api/certification-centers/invalid/sessions',
        validPayload,
      );

      // then
      expect(response.statusCode).to.equal(400);
    });

    it('should return 400 when time is invalid', async function () {
      // given
      const httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);
      const payload = { data: { attributes: { ...validPayload.data.attributes, time: '25:00' } } };

      // when
      const response = await httpTestServer.request('POST', '/api/certification-centers/123/sessions', payload);

      // then
      expect(response.statusCode).to.equal(400);
    });

    it('should return 403 when user is not member of the certification center', async function () {
      // given
      sinon.stub(securityPreHandlers, 'checkUserIsMemberOfCertificationCenter').callsFake((request, h) =>
        h
          .response({ errors: new Error('forbidden') })
          .code(403)
          .takeover(),
      );
      const httpTestServer = new HttpTestServer();
      await httpTestServer.register(moduleUnderTest);

      // when
      const response = await httpTestServer.request('POST', '/api/certification-centers/123/sessions', validPayload);

      // then
      expect(response.statusCode).to.equal(403);
    });
  });
});
