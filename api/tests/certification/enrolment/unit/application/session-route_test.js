import { expect } from 'chai';
import sinon from 'sinon';

import { sessionController } from '../../../../../src/certification/enrolment/application/session-controller.js';
import { sessionRoute as moduleUnderTest } from '../../../../../src/certification/enrolment/application/session-route.js';
import { authorization } from '../../../../../src/certification/shared/application/pre-handlers/authorization.js';
import { HttpTestServer } from '../../../../tooling/server/http-test-server.js';

describe('Certification | Enrolment | Unit | Application | Routes | session-route', function () {
  describe('POST /api/sessions/{sessionId}/candidate-participation', function () {
    const correctAttributes = {
      'first-name': 'prenom',
      'last-name': 'nom',
      birthdate: '2000-01-01',
      'irrelevant-attribute': 'coucou maman',
    };

    context('when the payload is correct', function () {
      it('should return 200', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').returns(true);
        sinon.stub(sessionController, 'createCandidateParticipation').returns('ok');
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('POST', '/api/sessions/1/candidate-participation', {
          data: {
            attributes: correctAttributes,
            type: 'certification-candidates',
          },
        });

        // then
        expect(response.statusCode).to.equal(200);
      });
    });

    context('when the payload is incorrect', function () {
      it('should return 400 when firstName is invalid', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').returns(true);
        sinon.stub(sessionController, 'createCandidateParticipation').returns('ok');
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('POST', '/api/sessions/1/candidate-participation', {
          data: {
            attributes: {
              ...correctAttributes,
              'first-name': 123,
            },
            type: 'certification-candidates',
          },
        });

        // then
        expect(response.statusCode).to.equal(400);
        const { errors } = JSON.parse(response.payload);
        expect(errors[0].detail).to.equals('"data.attributes.first-name" must be a string');
      });

      it('should return 400 when lastName is invalid', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').returns(true);
        sinon.stub(sessionController, 'createCandidateParticipation').returns('ok');
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('POST', '/api/sessions/1/candidate-participation', {
          data: {
            attributes: {
              ...correctAttributes,
              'last-name': 123,
            },
            type: 'certification-candidates',
          },
        });

        // then
        expect(response.statusCode).to.equal(400);
        const { errors } = JSON.parse(response.payload);
        expect(errors[0].detail).to.equals('"data.attributes.last-name" must be a string');
      });

      it('should return 400 when birthdate is invalid', async function () {
        // given
        sinon.stub(authorization, 'verifySessionAuthorization').returns(true);
        sinon.stub(sessionController, 'createCandidateParticipation').returns('ok');
        const httpTestServer = new HttpTestServer();
        await httpTestServer.register(moduleUnderTest);

        // when
        const response = await httpTestServer.request('POST', '/api/sessions/1/candidate-participation', {
          data: {
            attributes: {
              ...correctAttributes,
              birthdate: 'salut',
            },
            type: 'certification-candidates',
          },
        });

        // then
        expect(response.statusCode).to.equal(400);
        const { errors } = JSON.parse(response.payload);
        expect(errors[0].detail).to.equals('"data.attributes.birthdate" must be in YYYY-MM-DD format');
      });
    });
  });
});
